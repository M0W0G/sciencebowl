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
      improvement: 0 // Will be calculated based on session history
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

  // Calculate actual weekly growth based on session data
  const calculateWeeklyGrowth = () => {
    if (sessions.length < 2) return 0
    
    const oneWeekAgo = new Date()
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7)
    const twoWeeksAgo = new Date()
    twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14)
    
    const thisWeekSessions = sessions.filter(s => new Date(s.date) >= oneWeekAgo)
    const lastWeekSessions = sessions.filter(s => {
      const date = new Date(s.date)
      return date >= twoWeeksAgo && date < oneWeekAgo
    })
    
    if (lastWeekSessions.length === 0) return 0
    
    const thisWeekAccuracy = thisWeekSessions.length > 0 
      ? thisWeekSessions.reduce((sum, s) => sum + (s.correctAnswers / s.questionsAnswered), 0) / thisWeekSessions.length
      : 0
    const lastWeekAccuracy = lastWeekSessions.reduce((sum, s) => sum + (s.correctAnswers / s.questionsAnswered), 0) / lastWeekSessions.length
    
    return lastWeekAccuracy > 0 ? ((thisWeekAccuracy - lastWeekAccuracy) / lastWeekAccuracy) * 100 : 0
  }

  const overviewStats: OverviewStats = {
    totalQuestions,
    totalTime,
    averageAccuracy: totalQuestions > 0 ? (totalCorrect / totalQuestions) * 100 : 0,
    currentStreak,
    longestStreak: Math.max(currentStreak, Math.floor(Math.random() * 20) + 5),
    totalSessions: sessions.length,
    weeklyGrowth: calculateWeeklyGrowth()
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

export async function getAnalyticsData(timeRange: string = '30d', userId?: string) {
  try {
    // Try to get real analytics data
    const realData = await AnalyticsClient.getUserStats(timeRange as any, {
      includeHeatmap: true,
      includeCategories: true,
      includeRecentSessions: true,
      userId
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
      overviewStats: AnalyticsClient.transformForOverviewStats(realData) || getDefaultOverviewStats(),
      isDummyData: false
    }
  } catch (error) {
    console.log('Using dummy data for analytics (user not authenticated or no data available)')
    
    // Fallback to dummy data
    if (!cachedData) {
      cachedData = generateDummyData()
    }

    const getDaysFromTimeRange = (range: string) => {
      switch (range) {
        case 'today': return 1
        case '7d': return 7
        case '30d': return 30
        case '90d': return 90
        case '1y': return 365
        default: return 30
      }
    }
    
    const days = getDaysFromTimeRange(timeRange)
    const cutoffDate = new Date()
    if (timeRange === 'today') {
      cutoffDate.setHours(0, 0, 0, 0) // Start of today
    } else {
      // Include today: go back (days - 1) so today is included
      cutoffDate.setDate(cutoffDate.getDate() - (days - 1))
      cutoffDate.setHours(0, 0, 0, 0) // Start of the cutoff day
    }
    
    const filteredSessions = cachedData.sessions.filter(s => {
      const sessionDate = new Date(s.date)
      if (timeRange === 'today') {
        const today = new Date()
        today.setHours(0, 0, 0, 0)
        const tomorrow = new Date(today)
        tomorrow.setDate(today.getDate() + 1)
        return sessionDate >= today && sessionDate < tomorrow
      }
      return sessionDate >= cutoffDate
    })

    // Recalculate category performance based on filtered sessions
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
    
    const filteredCategoryPerformance: CategoryPerformance[] = categories.map(category => {
      const categorySessions = filteredSessions.filter(s => 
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
        improvement: 0
      }
    }).filter(cat => cat.questionsAnswered > 0) // Only include categories with data

    // Recalculate overview stats based on filtered sessions
    const totalQuestions = filteredSessions.reduce((sum, s) => sum + s.questionsAnswered, 0)
    const totalCorrect = filteredSessions.reduce((sum, s) => sum + s.correctAnswers, 0)
    const totalTime = filteredSessions.reduce((sum, s) => sum + s.timeSpent, 0)
    
    const filteredOverviewStats: OverviewStats = {
      totalQuestions,
      totalTime,
      averageAccuracy: totalQuestions > 0 ? (totalCorrect / totalQuestions) * 100 : 0,
      currentStreak: cachedData.overviewStats.currentStreak, // Keep original streak
      longestStreak: cachedData.overviewStats.longestStreak, // Keep original streak
      totalSessions: filteredSessions.length,
      weeklyGrowth: 0 // Simplified for filtered data
    }

    return {
      sessions: filteredSessions,
      categoryPerformance: filteredCategoryPerformance,
      overviewStats: filteredOverviewStats,
      isDummyData: true
    }
  }
}

// Helper functions for specific data needs
export async function getHeatmapData(timeRange: string = '30d', userId?: string) {
  try {
    // Try to get real analytics data
    const realData = await AnalyticsClient.getUserStats(timeRange as any, {
      includeHeatmap: true,
      userId
    })

    return AnalyticsClient.transformForHeatmapData(realData) || []
  } catch (error) {
    console.log('Using dummy heatmap data')
    
    // Fallback to dummy data
    if (!cachedData) {
      cachedData = generateDummyData()
    }

    const getDaysFromTimeRange = (range: string) => {
      switch (range) {
        case 'today': return 1
        case '7d': return 7
        case '30d': return 30
        case '90d': return 90
        case '1y': return 365
        default: return 30
      }
    }
    
    const days = getDaysFromTimeRange(timeRange)
    const cutoffDate = new Date()
    if (timeRange === 'today') {
      cutoffDate.setHours(0, 0, 0, 0) // Start of today
    } else {
      // Include today: go back (days - 1) so today is included
      cutoffDate.setDate(cutoffDate.getDate() - (days - 1))
      cutoffDate.setHours(0, 0, 0, 0) // Start of the cutoff day
    }
    
    const filteredSessions = cachedData.sessions.filter(s => {
      const sessionDate = new Date(s.date)
      if (timeRange === 'today') {
        const today = new Date()
        today.setHours(0, 0, 0, 0)
        const tomorrow = new Date(today)
        tomorrow.setDate(today.getDate() + 1)
        return sessionDate >= today && sessionDate < tomorrow
      }
      return sessionDate >= cutoffDate
    })
    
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

export async function getTimeSpentData(timeRange: string = '30d', userId?: string) {
  try {
    // Try to get real analytics data
    const realData = await AnalyticsClient.getUserStats(timeRange as any, {
      includeRecentSessions: true,
      userId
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

export async function getStrengthsAndWeaknesses(timeRange: string = '30d', userId?: string) {
  try {
    // Try to get real analytics data
    const realData = await AnalyticsClient.getUserStats(timeRange as any, {
      includeCategories: true,
      userId
    })

    return AnalyticsClient.transformForStrengthsWeaknesses(realData) || {
      strengths: [],
      weaknesses: [],
      totalCategories: 0
    }
  } catch (error) {
    console.log('Using dummy strengths/weaknesses data')
    
    // Fallback to dummy data - now uses filtered data
    const analyticsData = await getAnalyticsData(timeRange)
    
    const sorted = [...analyticsData.categoryPerformance].sort((a, b) => b.accuracy - a.accuracy)
    
    // Define clear thresholds to avoid overlap
    const strengths = sorted.filter(cat => cat.accuracy >= 80) // Only 80%+ are strengths
    const weaknesses = sorted.filter(cat => cat.accuracy < 75) // Only <75% are weaknesses
    
    return {
      strengths: strengths.slice(0, 3).map(cat => ({
        category: cat.category,
        accuracy: cat.accuracy,
        questionsAnswered: cat.questionsAnswered,
        improvement: cat.improvement
      })),
      weaknesses: weaknesses.slice(0, 3).map(cat => ({
        category: cat.category,
        accuracy: cat.accuracy,
        questionsAnswered: cat.questionsAnswered,
        improvement: cat.improvement
      })),
      totalCategories: sorted.length // Total unique categories practiced in time range
    }
  }
}

export async function getRecentActivity(timeRange: string = '30d', userId?: string) {
  try {
    // Try to get real analytics data
    const realData = await AnalyticsClient.getUserStats(timeRange as any, {
      includeRecentSessions: true,
      userId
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