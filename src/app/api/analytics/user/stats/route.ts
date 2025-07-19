import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { AnalyticsService } from '@/lib/analytics-service'
import { prisma } from '@/lib/prisma'

export async function GET(request: NextRequest) {
  try {
    // Get user session
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to view analytics' },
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

    // Get query parameters
    const { searchParams } = new URL(request.url)
    const timeRange = searchParams.get('timeRange') || '30d'
    const includeHeatmap = searchParams.get('includeHeatmap') === 'true'
    const includeCategories = searchParams.get('includeCategories') === 'true'
    const includeRecentSessions = searchParams.get('includeRecentSessions') === 'true'

    // Get user analytics
    const userAnalytics = await AnalyticsService.getUserAnalytics(user.id)

    // If no analytics exist, create a basic structure
    if (!userAnalytics) {
      const defaultAnalytics = {
        id: '',
        userId: user.id,
        totalQuestions: 0,
        totalCorrect: 0,
        totalTimeSpent: 0,
        totalSessions: 0,
        currentStreak: 0,
        longestStreak: 0,
        lastPracticeDate: null,
        averageResponseTime: null,
        averageAccuracy: null,
        averageSessionLength: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      }

      return NextResponse.json({
        success: true,
        userAnalytics: defaultAnalytics,
        categoryAnalytics: [],
        recentSessions: [],
        heatmapData: [],
        accuracyTrend: [],
        streakData: {
          currentStreak: 0,
          longestStreak: 0,
          streakDays: [],
        },
        message: 'No analytics data available yet. Start practicing to see your progress!'
      })
    }

    // Prepare response data
    const responseData: any = {
      success: true,
      userAnalytics,
      message: 'Analytics retrieved successfully'
    }

    // Get category analytics if requested
    if (includeCategories) {
      const categoryAnalytics = await AnalyticsService.getCategoryAnalytics(user.id)
      responseData.categoryAnalytics = categoryAnalytics.map(cat => ({
        ...cat,
        categoryName: (cat as any).category?.name || 'Unknown Category'
      }))
    }

    // Get recent sessions if requested
    if (includeRecentSessions) {
      const recentSessions = await AnalyticsService.getRecentSessions(user.id, 10)
      responseData.recentSessions = recentSessions.map(session => ({
        ...session,
        categoryName: (session as any).category?.name || 'Unknown Category',
        accuracy: session.questionsCount > 0 
          ? Math.round((session.correctAnswers / session.questionsCount) * 100 * 100) / 100
          : 0
      }))
    }

    // Get heatmap data if requested
    if (includeHeatmap) {
      const heatmapData = await AnalyticsService.getHeatmapData(user.id, timeRange)
      responseData.heatmapData = heatmapData
    }

    // Get accuracy trend
    const accuracyTrend = await AnalyticsService.getAccuracyTrend(user.id, timeRange)
    responseData.accuracyTrend = accuracyTrend

    // Get streak data
    const streakData = await AnalyticsService.calculateStreak(user.id)
    responseData.streakData = {
      currentStreak: streakData.currentStreak,
      longestStreak: streakData.longestStreak,
      streakDays: streakData.streakDays.map(date => date.toISOString().split('T')[0])
    }

    return NextResponse.json(responseData)

  } catch (error) {
    console.error('Error retrieving user analytics:', error)
    
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: 'An unexpected error occurred while retrieving analytics'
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
        { error: 'Unauthorized', message: 'Please log in to refresh analytics' },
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

    // Recalculate analytics from scratch
    const completedSessions = await prisma.practiceSession.findMany({
      where: {
        userId: user.id,
        status: 'COMPLETED',
      },
      select: {
        id: true,
        categoryId: true,
        questionsCount: true,
        correctAnswers: true,
        timeSpent: true,
        completedAt: true,
      },
      orderBy: {
        completedAt: 'desc',
      }
    })

    if (completedSessions.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No completed sessions found. Analytics not updated.',
        userAnalytics: null
      })
    }

    // Calculate totals
    const totalQuestions = completedSessions.reduce((sum, s) => sum + s.questionsCount, 0)
    const totalCorrect = completedSessions.reduce((sum, s) => sum + s.correctAnswers, 0)
    const totalTimeSpent = completedSessions.reduce((sum, s) => sum + s.timeSpent, 0)
    const totalSessions = completedSessions.length

    // Calculate streak
    const streakData = await AnalyticsService.calculateStreak(user.id)

    // Update or create user analytics
    const updatedAnalytics = await prisma.userAnalytics.upsert({
      where: { userId: user.id },
      update: {
        totalQuestions,
        totalCorrect,
        totalTimeSpent,
        totalSessions,
        currentStreak: streakData.currentStreak,
        longestStreak: streakData.longestStreak,
        lastPracticeDate: completedSessions[0]?.completedAt || null,
        averageAccuracy: totalQuestions > 0 ? (totalCorrect / totalQuestions) * 100 : 0,
        averageSessionLength: totalSessions > 0 ? totalTimeSpent / totalSessions / 60 : 0,
      },
      create: {
        userId: user.id,
        totalQuestions,
        totalCorrect,
        totalTimeSpent,
        totalSessions,
        currentStreak: streakData.currentStreak,
        longestStreak: streakData.longestStreak,
        lastPracticeDate: completedSessions[0]?.completedAt || null,
        averageAccuracy: totalQuestions > 0 ? (totalCorrect / totalQuestions) * 100 : 0,
        averageSessionLength: totalSessions > 0 ? totalTimeSpent / totalSessions / 60 : 0,
      },
    })

    // Recalculate category analytics
    const categoryStats = new Map<string, { questions: number, correct: number, time: number }>()
    
    for (const session of completedSessions) {
      const existing = categoryStats.get(session.categoryId) || { questions: 0, correct: 0, time: 0 }
      categoryStats.set(session.categoryId, {
        questions: existing.questions + session.questionsCount,
        correct: existing.correct + session.correctAnswers,
        time: existing.time + session.timeSpent,
      })
    }

    // Update category analytics
    for (const [categoryId, stats] of categoryStats) {
      await prisma.categoryAnalytics.upsert({
        where: { userId_categoryId: { userId: user.id, categoryId } },
        update: {
          questionsAnswered: stats.questions,
          correctAnswers: stats.correct,
          timeSpent: stats.time,
          accuracy: stats.questions > 0 ? (stats.correct / stats.questions) * 100 : 0,
          averageResponseTime: stats.questions > 0 ? (stats.time / stats.questions) * 1000 : 0,
          lastPracticed: completedSessions
            .filter(s => s.categoryId === categoryId)
            .sort((a, b) => b.completedAt!.getTime() - a.completedAt!.getTime())[0]?.completedAt || null,
        },
        create: {
          userId: user.id,
          categoryId,
          questionsAnswered: stats.questions,
          correctAnswers: stats.correct,
          timeSpent: stats.time,
          accuracy: stats.questions > 0 ? (stats.correct / stats.questions) * 100 : 0,
          averageResponseTime: stats.questions > 0 ? (stats.time / stats.questions) * 1000 : 0,
          lastPracticed: completedSessions
            .filter(s => s.categoryId === categoryId)
            .sort((a, b) => b.completedAt!.getTime() - a.completedAt!.getTime())[0]?.completedAt || null,
        },
      })
    }

    return NextResponse.json({
      success: true,
      message: 'Analytics refreshed successfully',
      userAnalytics: updatedAnalytics,
      streakData: {
        currentStreak: streakData.currentStreak,
        longestStreak: streakData.longestStreak,
        streakDays: streakData.streakDays.map(date => date.toISOString().split('T')[0])
      }
    })

  } catch (error) {
    console.error('Error refreshing user analytics:', error)
    
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: 'An unexpected error occurred while refreshing analytics'
      },
      { status: 500 }
    )
  }
}