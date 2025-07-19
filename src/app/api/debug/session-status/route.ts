import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { prisma } from '@/lib/prisma'

export async function GET(request: NextRequest) {
  try {
    // Get user session
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to view session status' },
        { status: 401 }
      )
    }

    // Get user from database
    const user = await prisma.user.findUnique({
      where: { auth0Sub: session.user.sub },
      select: { id: true, email: true }
    })

    if (!user) {
      return NextResponse.json(
        { error: 'User not found', message: 'User account not found in database' },
        { status: 404 }
      )
    }

    // Get all sessions for this user (recent ones)
    const sessions = await prisma.practiceSession.findMany({
      where: { userId: user.id },
      include: {
        category: { select: { name: true } },
        answerAttempts: { select: { id: true, isCorrect: true, attemptedAt: true } }
      },
      orderBy: { createdAt: 'desc' },
      take: 10
    })

    const now = new Date()
    const formattedSessions = sessions.map(s => {
      const elapsedMs = now.getTime() - s.startedAt.getTime()
      const elapsedSeconds = Math.floor(elapsedMs / 1000)
      const elapsedMinutes = Math.floor(elapsedSeconds / 60)
      
      return {
        id: s.id,
        status: s.status,
        category: s.category.name,
        startedAt: s.startedAt,
        completedAt: s.completedAt,
        timeSpentDb: s.timeSpent,
        actualElapsed: elapsedSeconds,
        elapsedMinutes: elapsedMinutes,
        discrepancy: elapsedSeconds - s.timeSpent,
        questionsCount: s.questionsCount,
        attemptsCount: s.answerAttempts.length,
        correctAnswers: s.correctAnswers,
        lastAttempt: s.answerAttempts.length > 0 
          ? s.answerAttempts[s.answerAttempts.length - 1].attemptedAt 
          : null,
        configuration: s.configuration
      }
    })

    return NextResponse.json({
      success: true,
      user: { id: user.id, email: user.email },
      sessions: formattedSessions,
      currentTime: now,
      message: 'Session status retrieved successfully'
    })

  } catch (error) {
    console.error('Error retrieving session status:', error)
    
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: 'An unexpected error occurred while retrieving session status'
      },
      { status: 500 }
    )
  }
}