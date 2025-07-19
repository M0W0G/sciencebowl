import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { prisma } from '@/lib/prisma'

export async function POST(request: NextRequest) {
  try {
    // Get user session
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to clear stats' },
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

    // Clear all user analytics data in a transaction
    await prisma.$transaction(async (tx) => {
      // Delete all answer attempts
      await tx.answerAttempt.deleteMany({
        where: { userId: user.id }
      })

      // Delete all practice sessions
      await tx.practiceSession.deleteMany({
        where: { userId: user.id }
      })

      // Delete all category analytics
      await tx.categoryAnalytics.deleteMany({
        where: { userId: user.id }
      })

      // Delete user analytics
      await tx.userAnalytics.deleteMany({
        where: { userId: user.id }
      })

      // Create fresh user analytics record
      await tx.userAnalytics.create({
        data: {
          userId: user.id,
          totalQuestions: 0,
          totalCorrect: 0,
          totalTimeSpent: 0,
          totalSessions: 0,
          currentStreak: 0,
          longestStreak: 0,
          averageResponseTime: 0,
          averageAccuracy: 0,
          averageSessionLength: 0,
        }
      })
    })

    return NextResponse.json({
      success: true,
      message: 'All analytics data has been cleared successfully',
      details: {
        userId: user.id,
        userEmail: user.email,
        clearedAt: new Date().toISOString()
      }
    })

  } catch (error) {
    console.error('Error clearing user stats:', error)
    
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: 'An unexpected error occurred while clearing user statistics'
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
        { error: 'Unauthorized', message: 'Please log in to view stats summary' },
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

    // Get counts of all data that would be deleted
    const [
      answerAttempts,
      practiceSessions,
      categoryAnalytics,
      userAnalytics
    ] = await Promise.all([
      prisma.answerAttempt.count({ where: { userId: user.id } }),
      prisma.practiceSession.count({ where: { userId: user.id } }),
      prisma.categoryAnalytics.count({ where: { userId: user.id } }),
      prisma.userAnalytics.count({ where: { userId: user.id } })
    ])

    return NextResponse.json({
      success: true,
      summary: {
        answerAttempts,
        practiceSessions,
        categoryAnalytics,
        userAnalytics,
        totalRecords: answerAttempts + practiceSessions + categoryAnalytics + userAnalytics
      },
      message: 'Stats summary retrieved successfully'
    })

  } catch (error) {
    console.error('Error getting user stats summary:', error)
    
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: 'An unexpected error occurred while retrieving stats summary'
      },
      { status: 500 }
    )
  }
}