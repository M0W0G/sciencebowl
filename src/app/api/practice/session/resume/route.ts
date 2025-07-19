import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { prisma } from '@/lib/prisma'

export async function GET(request: NextRequest) {
  try {
    // Get user session
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to resume sessions' },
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

    // Get session data with all related information
    const sessionData = await prisma.practiceSession.findUnique({
      where: { id: sessionId },
      include: {
        category: {
          select: { name: true, id: true }
        },
        answerAttempts: {
          include: {
            question: {
              select: {
                id: true,
                prompt: true,
                answer: true,
                difficulty: true,
                questionType: true,
                category: {
                  select: { name: true }
                }
              }
            }
          },
          orderBy: { attemptedAt: 'asc' }
        }
      }
    })

    if (!sessionData) {
      return NextResponse.json(
        { error: 'Session not found', message: 'Practice session not found' },
        { status: 404 }
      )
    }

    if (sessionData.userId !== user.id) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Session does not belong to the current user' },
        { status: 403 }
      )
    }

    // Calculate current elapsed time
    const currentTime = new Date()
    const elapsedTime = sessionData.status === 'ACTIVE' 
      ? Math.floor((currentTime.getTime() - sessionData.startedAt.getTime()) / 1000)
      : sessionData.timeSpent

    // Calculate accuracy
    const accuracy = sessionData.questionsCount > 0 
      ? (sessionData.correctAnswers / sessionData.questionsCount) * 100 
      : 0

    return NextResponse.json({
      success: true,
      sessionData: {
        id: sessionData.id,
        categoryName: sessionData.category.name,
        categoryId: sessionData.categoryId,
        sessionType: sessionData.sessionType,
        status: sessionData.status,
        startedAt: sessionData.startedAt,
        completedAt: sessionData.completedAt,
        questionsCount: sessionData.questionsCount,
        correctAnswers: sessionData.correctAnswers,
        timeSpent: elapsedTime,
        accuracy: Math.round(accuracy * 100) / 100,
        configuration: sessionData.configuration,
        attempts: sessionData.answerAttempts.map(attempt => ({
          id: attempt.id,
          questionId: attempt.questionId,
          submittedAnswer: attempt.submittedAnswer,
          isCorrect: attempt.isCorrect,
          responseTime: attempt.responseTime,
          attemptedAt: attempt.attemptedAt,
          question: {
            id: attempt.question.id,
            prompt: attempt.question.prompt,
            answer: attempt.question.answer,
            difficulty: attempt.question.difficulty,
            questionType: attempt.question.questionType,
            category: attempt.question.category.name
          }
        }))
      },
      message: 'Session data retrieved successfully'
    })

  } catch (error) {
    console.error('Error retrieving session data:', error)
    
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: 'An unexpected error occurred while retrieving session data'
      },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    // Get user session
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to resume sessions' },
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

    // Parse request body
    const body = await request.json()
    const { sessionId } = body

    if (!sessionId) {
      return NextResponse.json(
        { error: 'Session ID required', message: 'Session ID is required in request body' },
        { status: 400 }
      )
    }

    // Verify session exists and belongs to user
    const sessionData = await prisma.practiceSession.findUnique({
      where: { id: sessionId },
      select: {
        id: true,
        userId: true,
        status: true,
        startedAt: true,
        timeSpent: true
      }
    })

    if (!sessionData) {
      return NextResponse.json(
        { error: 'Session not found', message: 'Practice session not found' },
        { status: 404 }
      )
    }

    if (sessionData.userId !== user.id) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Session does not belong to the current user' },
        { status: 403 }
      )
    }

    if (sessionData.status !== 'ACTIVE') {
      return NextResponse.json(
        { 
          error: 'Session not resumable',
          message: `Session is ${sessionData.status.toLowerCase()} and cannot be resumed`,
          sessionStatus: sessionData.status
        },
        { status: 409 }
      )
    }

    // Just update the updatedAt timestamp - preserve original startedAt
    await prisma.practiceSession.update({
      where: { id: sessionId },
      data: {
        updatedAt: new Date()
      }
    })

    return NextResponse.json({
      success: true,
      message: 'Session resumed successfully',
      sessionId: sessionId,
      resumedAt: new Date(),
      originalStartedAt: sessionData.startedAt
    })

  } catch (error) {
    console.error('Error resuming session:', error)
    
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: 'An unexpected error occurred while resuming the session'
      },
      { status: 500 }
    )
  }
}