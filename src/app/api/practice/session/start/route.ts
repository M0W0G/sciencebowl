import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { z } from 'zod'
import { AnalyticsService } from '@/lib/analytics-service'
import { prisma } from '@/lib/prisma'

// Validation schema
const startSessionSchema = z.object({
  categoryId: z.string().min(1, 'Category ID is required'),
  sessionType: z.enum(['FLASHCARD', 'TIMED', 'ADAPTIVE']),
  configuration: z.object({
    questionCount: z.number().min(1).max(100),
    questionTypes: z.array(z.string()).min(1, 'At least one question type is required'),
    difficulties: z.array(z.string()).min(1, 'At least one difficulty is required'),
    randomizeQuestions: z.boolean().default(true),
    showExplanations: z.boolean().default(true),
    timeLimit: z.number().optional(),
  }),
})

export async function POST(request: NextRequest) {
  try {
    // Get user session
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to start a practice session' },
        { status: 401 }
      )
    }

    // Get user from database
    const user = await prisma.user.findUnique({
      where: { auth0Sub: session.user.sub },
      select: { id: true, email: true, name: true }
    })

    if (!user) {
      return NextResponse.json(
        { error: 'User not found', message: 'User account not found in database' },
        { status: 404 }
      )
    }

    // Parse and validate request body
    const body = await request.json()
    const validationResult = startSessionSchema.safeParse(body)
    
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: 'Validation failed', 
          message: 'Invalid request data',
          details: validationResult.error.issues
        },
        { status: 400 }
      )
    }

    const { categoryId, sessionType, configuration } = validationResult.data

    // Validate category exists
    const category = await prisma.category.findUnique({
      where: { id: categoryId },
      select: { id: true, name: true }
    })

    if (!category) {
      return NextResponse.json(
        { error: 'Category not found', message: 'The specified category does not exist' },
        { status: 404 }
      )
    }

    // Clean up any abandoned sessions (older than 2 hours)
    const twoHoursAgo = new Date()
    twoHoursAgo.setHours(twoHoursAgo.getHours() - 2)
    
    await prisma.practiceSession.updateMany({
      where: {
        userId: user.id,
        status: 'ACTIVE',
        createdAt: {
          lt: twoHoursAgo
        }
      },
      data: {
        status: 'ABANDONED'
      }
    })

    // Check if user has a recent active session (within last 2 hours)
    const activeSession = await prisma.practiceSession.findFirst({
      where: {
        userId: user.id,
        status: 'ACTIVE',
        createdAt: {
          gte: twoHoursAgo
        }
      },
      select: { 
        id: true, 
        createdAt: true,
        questionsCount: true,
        categoryId: true,
        sessionType: true,
        configuration: true,
        correctAnswers: true,
        timeSpent: true,
        category: {
          select: { name: true }
        }
      }
    })

    if (activeSession) {
      return NextResponse.json(
        { 
          error: 'Active session exists',
          message: `You have an active practice session in ${activeSession.category.name} with ${activeSession.questionsCount} questions answered. Please complete or abandon it before starting a new one.`,
          activeSessionId: activeSession.id,
          sessionDetails: {
            categoryName: activeSession.category.name,
            categoryId: activeSession.categoryId,
            questionsAnswered: activeSession.questionsCount,
            startedAt: activeSession.createdAt,
            sessionType: activeSession.sessionType,
            configuration: activeSession.configuration,
            correctAnswers: activeSession.correctAnswers,
            timeSpent: activeSession.timeSpent
          }
        },
        { status: 409 }
      )
    }

    // Recursive function to get all descendant categories
    const getAllDescendantIds = async (parentId: string): Promise<string[]> => {
      const children = await prisma.category.findMany({
        where: { parentId },
        select: { id: true }
      });
      
      const childIds = children.map(child => child.id);
      const descendantIds = await Promise.all(
        childIds.map(childId => getAllDescendantIds(childId))
      );
      
      return [...childIds, ...descendantIds.flat()];
    };

    // Get all descendant category IDs and include them automatically
    const descendantIds = await getAllDescendantIds(categoryId);
    const categoryIds = descendantIds.length > 0 
      ? [categoryId, ...descendantIds] 
      : [categoryId];

    // Validate question availability
    const availableQuestions = await prisma.question.count({
      where: {
        categoryId: { in: categoryIds },
        questionType: { in: configuration.questionTypes as any[] },
        difficulty: { in: configuration.difficulties as any[] },
      }
    })

    if (availableQuestions < configuration.questionCount) {
      return NextResponse.json(
        { 
          error: 'Insufficient questions',
          message: `Only ${availableQuestions} questions available for the selected criteria. Requested: ${configuration.questionCount}`,
          available: availableQuestions,
          requested: configuration.questionCount
        },
        { status: 400 }
      )
    }

    // Create practice session with transaction to prevent race conditions
    let sessionId: string
    
    try {
      sessionId = await prisma.$transaction(async (tx) => {
        // Double-check no active session exists in this transaction
        const existingActive = await tx.practiceSession.findFirst({
          where: {
            userId: user.id,
            status: 'ACTIVE'
          }
        })
        
        if (existingActive) {
          throw new Error('Active session already exists')
        }
        
        // Create the session
        const session = await tx.practiceSession.create({
          data: {
            userId: user.id,
            categoryId,
            sessionType,
            configuration: configuration as any,
            status: 'ACTIVE',
          },
        })
        
        return session.id
      }, {
        maxWait: 5000, // Maximum time to wait for a transaction slot
        timeout: 10000, // Maximum time for the transaction itself
      })
    } catch (error: any) {
      console.error('Transaction failed:', error)
      
      // Check if a session was created despite the error
      const possibleSession = await prisma.practiceSession.findFirst({
        where: {
          userId: user.id,
          categoryId,
          status: 'ACTIVE',
          createdAt: {
            gte: new Date(Date.now() - 5000) // Created in last 5 seconds
          }
        }
      })
      
      if (possibleSession) {
        console.log('Session was created despite transaction error, returning it')
        sessionId = possibleSession.id
      } else {
        throw error
      }
    }

    // Get the created session details for proper time tracking
    const createdSession = await prisma.practiceSession.findUnique({
      where: { id: sessionId },
      select: { id: true, startedAt: true }
    })

    // Return success response with startedAt for accurate frontend timing
    return NextResponse.json({
      success: true,
      sessionId,
      startedAt: createdSession?.startedAt || new Date(),
      message: 'Practice session started successfully',
      category: category.name,
      configuration
    })

  } catch (error) {
    console.error('Error starting practice session:', error)
    
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: 'An unexpected error occurred while starting the practice session'
      },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    // Get user session
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to view active sessions' },
        { status: 401 }
      )
    }

    // Get user from database
    const user = await prisma.user.findUnique({
      where: { auth0Sub: session.user.sub },
      select: { id: true }
    })

    if (!user) {
      return NextResponse.json(
        { error: 'User not found', message: 'User account not found in database' },
        { status: 404 }
      )
    }

    // Get active session
    const activeSession = await prisma.practiceSession.findFirst({
      where: {
        userId: user.id,
        status: 'ACTIVE',
      },
      include: {
        category: {
          select: { name: true }
        }
      }
    })

    if (!activeSession) {
      return NextResponse.json({
        success: true,
        activeSession: null,
        message: 'No active practice session found'
      })
    }

    return NextResponse.json({
      success: true,
      activeSession: {
        id: activeSession.id,
        categoryName: activeSession.category.name,
        sessionType: activeSession.sessionType,
        startedAt: activeSession.startedAt,
        questionsCount: activeSession.questionsCount,
        correctAnswers: activeSession.correctAnswers,
        configuration: activeSession.configuration
      },
      message: 'Active session retrieved successfully'
    })

  } catch (error) {
    console.error('Error retrieving active session:', error)
    
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: 'An unexpected error occurred while retrieving the active session'
      },
      { status: 500 }
    )
  }
}