import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'

// Validation schema
const abandonSessionSchema = z.object({
  sessionId: z.string().min(1, 'Session ID is required').optional(),
  abandonAll: z.boolean().optional()
})

export async function POST(request: NextRequest) {
  try {
    // Get user session
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to abandon sessions' },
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
    const validationResult = abandonSessionSchema.safeParse(body)
    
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

    const { sessionId, abandonAll } = validationResult.data

    if (abandonAll) {
      // Abandon all active sessions for this user
      const result = await prisma.practiceSession.updateMany({
        where: {
          userId: user.id,
          status: 'ACTIVE'
        },
        data: {
          status: 'ABANDONED',
          completedAt: new Date()
        }
      })

      return NextResponse.json({
        success: true,
        message: `Successfully abandoned ${result.count} active session(s)`,
        abandonedCount: result.count
      })
    }

    if (sessionId) {
      // Abandon specific session
      const existingSession = await prisma.practiceSession.findUnique({
        where: { id: sessionId },
        select: { 
          id: true,
          userId: true,
          status: true,
          questionsCount: true,
          category: {
            select: { name: true }
          }
        }
      })

      if (!existingSession) {
        return NextResponse.json(
          { error: 'Session not found', message: 'Practice session not found' },
          { status: 404 }
        )
      }

      if (existingSession.userId !== user.id) {
        return NextResponse.json(
          { error: 'Unauthorized', message: 'Session does not belong to the current user' },
          { status: 403 }
        )
      }

      if (existingSession.status !== 'ACTIVE') {
        return NextResponse.json(
          { 
            error: 'Session not active',
            message: `Session is already ${existingSession.status.toLowerCase()}`,
            sessionStatus: existingSession.status
          },
          { status: 409 }
        )
      }

      // Update session to abandoned
      await prisma.practiceSession.update({
        where: { id: sessionId },
        data: {
          status: 'ABANDONED',
          completedAt: new Date()
        }
      })

      return NextResponse.json({
        success: true,
        message: `Successfully abandoned practice session in ${existingSession.category.name}`,
        sessionDetails: {
          categoryName: existingSession.category.name,
          questionsAnswered: existingSession.questionsCount
        }
      })
    }

    // If neither sessionId nor abandonAll is provided, abandon all active sessions
    const result = await prisma.practiceSession.updateMany({
      where: {
        userId: user.id,
        status: 'ACTIVE'
      },
      data: {
        status: 'ABANDONED',
        completedAt: new Date()
      }
    })

    return NextResponse.json({
      success: true,
      message: result.count > 0 
        ? `Successfully abandoned ${result.count} active session(s)` 
        : 'No active sessions found to abandon',
      abandonedCount: result.count
    })

  } catch (error) {
    console.error('Error abandoning practice session:', error)
    
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: 'An unexpected error occurred while abandoning the practice session'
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

    // Get all active sessions
    const activeSessions = await prisma.practiceSession.findMany({
      where: {
        userId: user.id,
        status: 'ACTIVE'
      },
      include: {
        category: {
          select: { name: true }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    return NextResponse.json({
      success: true,
      activeSessions: activeSessions.map(session => ({
        id: session.id,
        categoryName: session.category.name,
        sessionType: session.sessionType,
        startedAt: session.startedAt,
        questionsCount: session.questionsCount,
        correctAnswers: session.correctAnswers,
        timeSpent: session.timeSpent
      })),
      message: `Found ${activeSessions.length} active session(s)`
    })

  } catch (error) {
    console.error('Error retrieving active sessions:', error)
    
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: 'An unexpected error occurred while retrieving active sessions'
      },
      { status: 500 }
    )
  }
}