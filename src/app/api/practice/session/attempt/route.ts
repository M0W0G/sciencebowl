import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { z } from 'zod'
import { AnalyticsService } from '@/lib/analytics-service'
import { prisma } from '@/lib/prisma'

// Validation schema
const recordAttemptSchema = z.object({
  sessionId: z.string().min(1, 'Session ID is required'),
  questionId: z.string().min(1, 'Question ID is required'),
  submittedAnswer: z.string(),
  isCorrect: z.boolean(),
  responseTime: z.number().optional(),
})

export async function POST(request: NextRequest) {
  try {
    // Get user session
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to record answer attempts' },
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
    const validationResult = recordAttemptSchema.safeParse(body)
    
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

    const { sessionId, questionId, submittedAnswer, isCorrect, responseTime } = validationResult.data

    // Validate session exists and belongs to user
    const isValidSession = await AnalyticsService.validateSession(sessionId, user.id)
    
    if (!isValidSession) {
      return NextResponse.json(
        { 
          error: 'Invalid session',
          message: 'Session not found or does not belong to the current user'
        },
        { status: 404 }
      )
    }

    // Validate question exists
    const question = await prisma.question.findUnique({
      where: { id: questionId },
      select: { id: true, categoryId: true }
    })

    if (!question) {
      return NextResponse.json(
        { error: 'Question not found', message: 'The specified question does not exist' },
        { status: 404 }
      )
    }

    // Check if this question has already been attempted in this session
    const existingAttempt = await prisma.answerAttempt.findFirst({
      where: {
        sessionId,
        questionId,
        userId: user.id,
      },
      select: { id: true }
    })

    if (existingAttempt) {
      // Return success if the attempt already exists (idempotent behavior)
      const updatedSession = await prisma.practiceSession.findUnique({
        where: { id: sessionId },
        select: {
          questionsCount: true,
          correctAnswers: true,
          configuration: true,
        }
      })

      if (updatedSession) {
        const totalQuestions = (updatedSession.configuration as any).questionCount
        const progress = (updatedSession.questionsCount / totalQuestions) * 100
        const accuracy = updatedSession.questionsCount > 0 
          ? (updatedSession.correctAnswers / updatedSession.questionsCount) * 100 
          : 0

        return NextResponse.json({
          success: true,
          message: 'Answer attempt already recorded',
          alreadyRecorded: true,
          sessionStats: {
            questionsAnswered: updatedSession.questionsCount,
            correctAnswers: updatedSession.correctAnswers,
            accuracy: Math.round(accuracy * 100) / 100,
            progress: Math.round(progress * 100) / 100,
            remaining: totalQuestions - updatedSession.questionsCount
          }
        })
      }

      return NextResponse.json(
        { 
          error: 'Question already attempted',
          message: 'This question has already been attempted in this session'
        },
        { status: 409 }
      )
    }

    // Record the answer attempt
    await AnalyticsService.recordAnswerAttempt(
      user.id,
      sessionId,
      questionId,
      submittedAnswer,
      isCorrect,
      responseTime
    )

    // Get updated session statistics
    const updatedSession = await prisma.practiceSession.findUnique({
      where: { id: sessionId },
      select: {
        questionsCount: true,
        correctAnswers: true,
        configuration: true,
      }
    })

    if (!updatedSession) {
      return NextResponse.json(
        { error: 'Session not found after update' },
        { status: 500 }
      )
    }

    // Calculate progress
    const totalQuestions = (updatedSession.configuration as any).questionCount
    const progress = (updatedSession.questionsCount / totalQuestions) * 100
    const accuracy = updatedSession.questionsCount > 0 
      ? (updatedSession.correctAnswers / updatedSession.questionsCount) * 100 
      : 0

    // Return success response
    return NextResponse.json({
      success: true,
      message: 'Answer attempt recorded successfully',
      sessionStats: {
        questionsAnswered: updatedSession.questionsCount,
        correctAnswers: updatedSession.correctAnswers,
        accuracy: Math.round(accuracy * 100) / 100,
        progress: Math.round(progress * 100) / 100,
        remaining: totalQuestions - updatedSession.questionsCount
      }
    })

  } catch (error) {
    console.error('Error recording answer attempt:', error)
    
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: 'An unexpected error occurred while recording the answer attempt'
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
        { error: 'Unauthorized', message: 'Please log in to view attempts' },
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

    // Get sessionId from query params
    const { searchParams } = new URL(request.url)
    const sessionId = searchParams.get('sessionId')

    if (!sessionId) {
      return NextResponse.json(
        { error: 'Session ID required', message: 'Session ID is required as a query parameter' },
        { status: 400 }
      )
    }

    // Validate session belongs to user
    const isValidSession = await AnalyticsService.validateSession(sessionId, user.id)
    
    if (!isValidSession) {
      return NextResponse.json(
        { 
          error: 'Invalid session',
          message: 'Session not found or does not belong to the current user'
        },
        { status: 404 }
      )
    }

    // Get all attempts for this session
    const attempts = await prisma.answerAttempt.findMany({
      where: {
        sessionId,
        userId: user.id,
      },
      include: {
        question: {
          select: {
            id: true,
            prompt: true,
            answer: true,
            difficulty: true,
            questionType: true,
            category: {
              select: {
                name: true,
              }
            }
          }
        }
      },
      orderBy: {
        attemptedAt: 'asc'
      }
    })

    return NextResponse.json({
      success: true,
      attempts: attempts.map(attempt => ({
        id: attempt.id,
        questionId: attempt.questionId,
        submittedAnswer: attempt.submittedAnswer,
        isCorrect: attempt.isCorrect,
        responseTime: attempt.responseTime,
        attemptedAt: attempt.attemptedAt,
        question: {
          prompt: attempt.question.prompt,
          answer: attempt.question.answer,
          difficulty: attempt.question.difficulty,
          questionType: attempt.question.questionType,
          category: attempt.question.category.name,
        }
      })),
      message: 'Session attempts retrieved successfully'
    })

  } catch (error) {
    console.error('Error retrieving session attempts:', error)
    
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: 'An unexpected error occurred while retrieving session attempts'
      },
      { status: 500 }
    )
  }
}