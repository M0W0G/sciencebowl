// Analytics data service for dashboard components
// Now uses real API calls with fallback to dummy data for development

import { AnalyticsClient } from './analytics-client'

export interface PracticeSession {
  id: string
  date: string
  questionsAnswered: number
  correctAnswers: number
  timeSpent: number // in minutes
  categories: { name: string; correct: number; total: number }[]
  difficulty: 'EASY' | 'MEDIUM' | 'HARD' | 'VERY_HARD'
  sessionType: 'FLASHCARD' | 'TIMED' | 'ADAPTIVE'
}

export interface CategoryPerformance {
  category: string
  accuracy: number
  questionsAnswered: number
  timeSpent: number
  avgTimePerQuestion: number
  improvement: number // percentage change
}

export interface OverviewStats {
  totalQuestions: number
  totalTime: number
  averageAccuracy: number
  currentStreak: number
  longestStreak: number
  totalSessions: number
  weeklyGrowth: number
}

// Generate dummy data for the last year
function generateDummyData(): {
  sessions: PracticeSession[]
  categoryPerformance: CategoryPerformance[]
  overviewStats: OverviewStats
} {
  const sessions: PracticeSession[] = []
  const categories = [
    'Science & Mathematics',
    'Literature',
    'History',
    'Fine Arts',
    'Social Sciences',
    'Geography',
    'Philosophy',
    'Religion & Mythology'
  ]
  
  const difficulties: Array<'EASY' | 'MEDIUM' | 'HARD' | 'VERY_HARD'> = ['EASY', 'MEDIUM', 'HARD', 'VERY_HARD']
  const sessionTypes: Array<'FLASHCARD' | 'TIMED' | 'ADAPTIVE'> = ['FLASHCARD', 'TIMED', 'ADAPTIVE']

  // Generate sessions for the last 365 days
  for (let i = 0; i < 365; i++) {
    const date = new Date()
    date.setDate(date.getDate() - i)
    
    // Random chance of practicing (higher for recent days)
    const practiceChance = Math.random() * (1 - i / 500)
    
    if (practiceChance > 0.3) {
      const questionsAnswered = Math.floor(Math.random() * 30) + 5
      const correctAnswers = Math.floor(questionsAnswered * (0.6 + Math.random() * 0.3))
      const timeSpent = Math.floor(Math.random() * 60) + 10
      
      // Generate category performance for this session
      const sessionCategories = categories
        .sort(() => Math.random() - 0.5)
        .slice(0, Math.floor(Math.random() * 3) + 1)
        .map(cat => ({
          name: cat,
          correct: Math.floor(Math.random() * 10) + 1,
          total: Math.floor(Math.random() * 15) + 5
        }))

      sessions.push({
        id: `session-${i}`,
        date: date.toISOString().split('T')[0],
        questionsAnswered,
        correctAnswers,
        timeSpent,
        categories: sessionCategories,
        difficulty: difficulties[Math.floor(Math.random() * difficulties.length)],
        sessionType: sessionTypes[Math.floor(Math.random() * sessionTypes.length)]
      })
    }
  }

  // Generate category performance summary
  const categoryPerformance: CategoryPerformance[] = categories.map(category => {
    const categorySessions = sessions.filter(s => 
      s.categories.some(c => c.name === category)
    )
    
    const totalQuestions = categorySessions.reduce((sum, s) => 
      sum + (s.categories.find(c => c.name === category)?.total || 0), 0
    )
    
    const totalCorrect = categorySessions.reduce((sum, s) => 
      sum + (s.categories.find(c => c.name === category)?.correct || 0), 0
    )
    
    const totalTime = categorySessions.reduce((sum, s) => sum + s.timeSpent, 0)
    
    return {
      category,
      accuracy: totalQuestions > 0 ? (totalCorrect / totalQuestions) * 100 : 0,
      questionsAnswered: totalQuestions,
      timeSpent: totalTime,
      avgTimePerQuestion: totalQuestions > 0 ? totalTime / totalQuestions : 0,
      improvement: (Math.random() - 0.5) * 20 // Random improvement percentage
    }
  })

  // Generate overview stats
  const totalQuestions = sessions.reduce((sum, s) => sum + s.questionsAnswered, 0)
  const totalCorrect = sessions.reduce((sum, s) => sum + s.correctAnswers, 0)
  const totalTime = sessions.reduce((sum, s) => sum + s.timeSpent, 0)
  
  // Calculate current streak
  let currentStreak = 0
  const today = new Date()
  for (let i = 0; i < 30; i++) {
    const checkDate = new Date(today)
    checkDate.setDate(today.getDate() - i)
    const dateStr = checkDate.toISOString().split('T')[0]
    
    if (sessions.some(s => s.date === dateStr)) {
      currentStreak++
    } else {
      break
    }
  }

  const overviewStats: OverviewStats = {
    totalQuestions,
    totalTime,
    averageAccuracy: totalQuestions > 0 ? (totalCorrect / totalQuestions) * 100 : 0,
    currentStreak,
    longestStreak: Math.max(currentStreak, Math.floor(Math.random() * 20) + 5),
    totalSessions: sessions.length,
    weeklyGrowth: (Math.random() - 0.3) * 50 // Random weekly growth
  }

  return {
    sessions: sessions.reverse(), // Most recent first
    categoryPerformance: categoryPerformance.sort((a, b) => b.accuracy - a.accuracy),
    overviewStats
  }
}

// Cache the generated data
let cachedData: ReturnType<typeof generateDummyData> | null = null

// Default overview stats for when user has no data
function getDefaultOverviewStats(): OverviewStats {
  return {
    totalQuestions: 0,
    totalTime: 0,
    averageAccuracy: 0,
    currentStreak: 0,
    longestStreak: 0,
    totalSessions: 0,
    weeklyGrowth: 0
  }
}

export async function getAnalyticsData(timeRange: string = '30d') {
  try {
    // Try to get real analytics data
    const realData = await AnalyticsClient.getUserStats(timeRange as any, {
      includeHeatmap: true,
      includeCategories: true,
      includeRecentSessions: true
    })

    // Transform real data to match expected interface
    const transformedSessions = (realData.recentSessions || []).map((session: any) => ({
      id: session.id,
      date: session.startedAt ? new Date(session.startedAt).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      questionsAnswered: session.questionsCount || 0,
      correctAnswers: session.correctAnswers || 0,
      timeSpent: (session.timeSpent || 0) / 60, // Convert seconds to minutes
      sessionType: session.sessionType || 'FLASHCARD',
      categories: [{ name: session.category?.name || 'Unknown' }]
    }))
    
    return {
      sessions: transformedSessions,
      categoryPerformance: AnalyticsClient.transformForCategoryPerformance(realData) || [],
      overviewStats: AnalyticsClient.transformForOverviewStats(realData) || getDefaultOverviewStats()
    }
  } catch (error) {
    console.log('Using dummy data for analytics (user not authenticated or no data available)')
    
    // Fallback to dummy data
    if (!cachedData) {
      cachedData = generateDummyData()
    }

    const days = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : timeRange === '90d' ? 90 : 365
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - days)
    
    const filteredSessions = cachedData.sessions.filter(s => 
      new Date(s.date) >= cutoffDate
    )

    return {
      sessions: filteredSessions,
      categoryPerformance: cachedData.categoryPerformance,
      overviewStats: cachedData.overviewStats
    }
  }
}

// Helper functions for specific data needs
export async function getHeatmapData(timeRange: string = '30d') {
  try {
    // Try to get real analytics data
    const realData = await AnalyticsClient.getUserStats(timeRange as any, {
      includeHeatmap: true
    })

    return AnalyticsClient.transformForHeatmapData(realData) || []
  } catch (error) {
    console.log('Using dummy heatmap data')
    
    // Fallback to dummy data
    if (!cachedData) {
      cachedData = generateDummyData()
    }

    const days = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : timeRange === '90d' ? 90 : 365
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - days)
    
    const filteredSessions = cachedData.sessions.filter(s => 
      new Date(s.date) >= cutoffDate
    )
    
    // Group sessions by date
    const dailyData = filteredSessions.reduce((acc, session) => {
      const date = session.date
      if (!acc[date]) {
        acc[date] = { date, questions: 0, sessions: 0 }
      }
      acc[date].questions += session.questionsAnswered
      acc[date].sessions += 1
      return acc
    }, {} as Record<string, { date: string; questions: number; sessions: number }>)

    return Object.values(dailyData)
  }
}

export async function getTimeSpentData(timeRange: string = '30d') {
  try {
    // Try to get real analytics data
    const realData = await AnalyticsClient.getUserStats(timeRange as any, {
      includeRecentSessions: true
    })

    return AnalyticsClient.transformForTimeSpentData(realData) || []
  } catch (error) {
    console.log('Using dummy time spent data')
    
    // Fallback to dummy data
    const analyticsData = await getAnalyticsData(timeRange)
    
    return analyticsData.sessions.map(session => ({
      date: session.date,
      timeSpent: session.timeSpent,
      questionsAnswered: session.questionsAnswered,
      efficiency: session.questionsAnswered / session.timeSpent
    }))
  }
}

export async function getStrengthsAndWeaknesses(timeRange: string = '30d') {
  try {
    // Try to get real analytics data
    const realData = await AnalyticsClient.getUserStats(timeRange as any, {
      includeCategories: true
    })

    return AnalyticsClient.transformForStrengthsWeaknesses(realData) || {
      strengths: [],
      weaknesses: []
    }
  } catch (error) {
    console.log('Using dummy strengths/weaknesses data')
    
    // Fallback to dummy data
    const analyticsData = await getAnalyticsData(timeRange)
    
    const sorted = [...analyticsData.categoryPerformance].sort((a, b) => b.accuracy - a.accuracy)
    
    return {
      strengths: sorted.slice(0, 3).map(cat => ({
        category: cat.category,
        accuracy: cat.accuracy,
        questionsAnswered: cat.questionsAnswered,
        improvement: cat.improvement
      })),
      weaknesses: sorted.slice(-3).reverse().map(cat => ({
        category: cat.category,
        accuracy: cat.accuracy,
        questionsAnswered: cat.questionsAnswered,
        improvement: cat.improvement
      }))
    }
  }
}

export async function getRecentActivity(timeRange: string = '30d') {
  try {
    // Try to get real analytics data
    const realData = await AnalyticsClient.getUserStats(timeRange as any, {
      includeRecentSessions: true
    })

    return AnalyticsClient.transformForRecentActivity(realData) || []
  } catch (error) {
    console.log('Using dummy recent activity data')
    
    // Fallback to dummy data
    const analyticsData = await getAnalyticsData(timeRange)
    
    return analyticsData.sessions.slice(0, 10).map(session => ({
      id: session.id,
      date: session.date,
      questionsAnswered: session.questionsAnswered,
      accuracy: (session.correctAnswers / session.questionsAnswered) * 100,
      timeSpent: session.timeSpent,
      sessionType: session.sessionType,
      topCategory: session.categories[0]?.name || 'Mixed'
    }))
  }
}