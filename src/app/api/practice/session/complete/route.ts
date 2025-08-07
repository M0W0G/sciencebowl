import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { z } from 'zod'
import { AnalyticsService } from '@/lib/analytics-service'
import { prisma } from '@/lib/prisma'

// Validation schema
const completeSessionSchema = z.object({
  sessionId: z.string().min(1, 'Session ID is required'),
  finalTimeSpent: z.number().min(0, 'Time spent must be non-negative'),
})

export async function POST(request: NextRequest) {
  let sessionId: string | undefined
  
  try {
    // Get user session
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to complete practice sessions' },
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
    const validationResult = completeSessionSchema.safeParse(body)
    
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

    const validatedData = validationResult.data
    sessionId = validatedData.sessionId
    const { finalTimeSpent } = validatedData

    // Validate session exists and belongs to user
    const existingSession = await prisma.practiceSession.findUnique({
      where: { id: sessionId },
      select: { 
        id: true,
        userId: true,
        status: true,
        questionsCount: true,
        correctAnswers: true,
        configuration: true,
        categoryId: true,
        sessionType: true,
        startedAt: true,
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
      // If session is already completed, return success with existing data
      if (existingSession.status === 'COMPLETED') {
        const accuracy = existingSession.questionsCount > 0 
          ? (existingSession.correctAnswers / existingSession.questionsCount) * 100 
          : 0

        return NextResponse.json({
          success: true,
          message: 'Session was already completed successfully',
          sessionSummary: {
            sessionId: existingSession.id,
            questionsCount: existingSession.questionsCount,
            correctAnswers: existingSession.correctAnswers,
            accuracy: Math.round(accuracy * 100) / 100,
            timeSpent: finalTimeSpent,
            alreadyCompleted: true
          }
        })
      }

      return NextResponse.json(
        { 
          error: 'Session not active',
          message: `Session is ${existingSession.status.toLowerCase()}`,
          sessionStatus: existingSession.status
        },
        { status: 409 }
      )
    }

    console.log(`🏁 Completing session ${sessionId} with ${finalTimeSpent}s`)
    
    // Complete the session and update analytics
    const completedSession = await AnalyticsService.completeSession(
      sessionId,
      finalTimeSpent
    )
    
    console.log(`✅ Session completion service returned:`, {
      id: completedSession.id,
      status: completedSession.status,
      timeSpent: completedSession.timeSpent,
      questionsCount: completedSession.questionsCount
    })

    // Calculate session statistics
    const accuracy = completedSession.questionsCount > 0 
      ? (completedSession.correctAnswers / completedSession.questionsCount) * 100 
      : 0

    const averageResponseTime = completedSession.questionsCount > 0 
      ? finalTimeSpent / completedSession.questionsCount 
      : 0

    // Get category name for response
    const category = await prisma.category.findUnique({
      where: { id: existingSession.categoryId },
      select: { name: true }
    })

    // Calculate grade based on accuracy
    const getGrade = (accuracy: number): string => {
      if (accuracy >= 90) return 'A'
      if (accuracy >= 80) return 'B'
      if (accuracy >= 70) return 'C'
      if (accuracy >= 60) return 'D'
      return 'F'
    }

    // Get updated user analytics
    const userAnalytics = await prisma.userAnalytics.findUnique({
      where: { userId: user.id },
      select: {
        totalQuestions: true,
        totalCorrect: true,
        totalSessions: true,
        currentStreak: true,
        averageAccuracy: true,
      }
    })

    // Return comprehensive session summary
    return NextResponse.json({
      success: true,
      message: 'Practice session completed successfully',
      sessionSummary: {
        sessionId: completedSession.id,
        category: category?.name || 'Unknown',
        sessionType: completedSession.sessionType,
        startedAt: existingSession.startedAt,
        completedAt: completedSession.completedAt,
        questionsCount: completedSession.questionsCount,
        correctAnswers: completedSession.correctAnswers,
        accuracy: Math.round(accuracy * 100) / 100,
        timeSpent: finalTimeSpent,
        averageTimePerQuestion: Math.round(averageResponseTime * 100) / 100,
        grade: getGrade(accuracy),
        configuration: existingSession.configuration,
      },
      userStats: userAnalytics ? {
        totalQuestions: userAnalytics.totalQuestions,
        totalCorrect: userAnalytics.totalCorrect,
        totalSessions: userAnalytics.totalSessions,
        currentStreak: userAnalytics.currentStreak,
        overallAccuracy: Math.round((userAnalytics.averageAccuracy || 0) * 100) / 100,
      } : null,
      recommendations: generateRecommendations(accuracy, finalTimeSpent, completedSession.questionsCount)
    })

  } catch (error) {
    console.error(`❌ Error in completion API:`, error)
    
    // Check if session was actually completed despite the error
    if (sessionId) {
      try {
        const finalCheck = await prisma.practiceSession.findUnique({
          where: { id: sessionId },
          select: { 
            status: true, 
            timeSpent: true, 
            completedAt: true,
            questionsCount: true,
            correctAnswers: true 
          }
        })
        
        if (finalCheck?.status === 'COMPLETED') {
          console.log(`✅ Session ${sessionId} was completed despite API error`)
          
          const accuracy = finalCheck.questionsCount > 0 
            ? (finalCheck.correctAnswers / finalCheck.questionsCount) * 100 
            : 0
          
          return NextResponse.json({
            success: true,
            message: 'Session completed successfully (recovered from error)',
            sessionSummary: {
              sessionId: sessionId,
              questionsCount: finalCheck.questionsCount,
              correctAnswers: finalCheck.correctAnswers,
              accuracy: Math.round(accuracy * 100) / 100,
              timeSpent: finalCheck.timeSpent,
              completedAt: finalCheck.completedAt,
              recovered: true
            }
          })
        }
      } catch (checkError) {
        console.error('Error checking final session status:', checkError)
      }
    }
    
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: `Failed to complete session: ${error instanceof Error ? error.message : 'Unknown error'}`
      },
      { status: 500 }
    )
  }
}

// Helper function to generate recommendations
function generateRecommendations(accuracy: number, timeSpent: number, questionsCount: number): string[] {
  const recommendations: string[] = []
  const avgTimePerQuestion = timeSpent / questionsCount

  // Accuracy-based recommendations
  if (accuracy < 60) {
    recommendations.push('Consider reviewing fundamental concepts before attempting more questions')
    recommendations.push('Focus on understanding explanations for incorrect answers')
  } else if (accuracy < 80) {
    recommendations.push('Good progress! Review areas where you made mistakes')
    recommendations.push('Try practicing similar questions to reinforce weak areas')
  } else if (accuracy >= 90) {
    recommendations.push('Excellent work! Consider increasing difficulty level')
    recommendations.push('Try timing yourself to improve speed')
  }

  // Time-based recommendations
  if (avgTimePerQuestion > 60) {
    recommendations.push('Take time to read questions carefully, but try to work more efficiently')
  } else if (avgTimePerQuestion < 15) {
    recommendations.push('Great speed! Make sure you\'re not rushing through questions')
  }

  // Session length recommendations
  if (questionsCount >= 20) {
    recommendations.push('Great practice session length! Consistency is key to improvement')
  } else if (questionsCount < 10) {
    recommendations.push('Consider practicing with more questions per session for better retention')
  }

  return recommendations
}

export async function GET(request: NextRequest) {
  try {
    // Get user session
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to view session history' },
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

    // Get query parameters
    const { searchParams } = new URL(request.url)
    const limit = parseInt(searchParams.get('limit') || '10')
    const offset = parseInt(searchParams.get('offset') || '0')
    const status = searchParams.get('status') || 'COMPLETED'

    // Get completed sessions
    const sessions = await prisma.practiceSession.findMany({
      where: {
        userId: user.id,
        status: status as any,
      },
      include: {
        category: {
          select: {
            name: true,
          }
        },
        _count: {
          select: {
            answerAttempts: true,
          }
        }
      },
      orderBy: {
        completedAt: 'desc',
      },
      take: limit,
      skip: offset,
    })

    // Format response
    const formattedSessions = sessions.map(session => ({
      id: session.id,
      category: session.category.name,
      sessionType: session.sessionType,
      status: session.status,
      startedAt: session.startedAt,
      completedAt: session.completedAt,
      questionsCount: session.questionsCount,
      correctAnswers: session.correctAnswers,
      accuracy: session.questionsCount > 0 
        ? Math.round((session.correctAnswers / session.questionsCount) * 100 * 100) / 100
        : 0,
      timeSpent: session.timeSpent,
      averageTimePerQuestion: session.questionsCount > 0 
        ? Math.round((session.timeSpent / session.questionsCount) * 100) / 100
        : 0,
      attemptsCount: session._count.answerAttempts,
      configuration: session.configuration,
    }))

    return NextResponse.json({
      success: true,
      sessions: formattedSessions,
      pagination: {
        limit,
        offset,
        count: sessions.length,
      },
      message: 'Session history retrieved successfully'
    })

  } catch (error) {
    console.error('Error retrieving session history:', error)
    
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: 'An unexpected error occurred while retrieving session history'
      },
      { status: 500 }
    )
  }
}