// Client-side analytics service for fetching real analytics data
// This replaces the dummy data with actual API calls

import { 
  UserAnalyticsData, 
  CategoryAnalyticsData, 
  PracticeSessionData,
  HeatmapData,
  TimeSpentData,
  CategoryPerformanceData,
  StrengthWeaknessData,
  AnalyticsOverview,
  RecentActivityData,
  TimeRange
} from '@/types/analytics'

export class AnalyticsClient {
  private static baseUrl = '/api/analytics'

  // Fetch comprehensive user analytics
  static async getUserStats(
    timeRange: TimeRange = '30d',
    options?: {
      includeHeatmap?: boolean
      includeCategories?: boolean
      includeRecentSessions?: boolean
    }
  ): Promise<{
    userAnalytics: UserAnalyticsData
    categoryAnalytics: CategoryAnalyticsData[]
    recentSessions: PracticeSessionData[]
    heatmapData: HeatmapData[]
    accuracyTrend: any[]
    streakData: {
      currentStreak: number
      longestStreak: number
      streakDays: string[]
    }
  }> {
    const params = new URLSearchParams({
      timeRange,
      ...(options?.includeHeatmap && { includeHeatmap: 'true' }),
      ...(options?.includeCategories && { includeCategories: 'true' }),
      ...(options?.includeRecentSessions && { includeRecentSessions: 'true' })
    })

    const response = await fetch(`${this.baseUrl}/user/stats?${params}`)
    
    if (!response.ok) {
      throw new Error(`Failed to fetch user stats: ${response.statusText}`)
    }
    
    return response.json()
  }

  // Refresh analytics data
  static async refreshAnalytics(): Promise<void> {
    const response = await fetch(`${this.baseUrl}/user/stats`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
    })
    
    if (!response.ok) {
      throw new Error(`Failed to refresh analytics: ${response.statusText}`)
    }
  }

  // Transform raw analytics data for dashboard components
  static transformForOverviewStats(data: any): AnalyticsOverview {
    const userAnalytics = data.userAnalytics || {}
    
    return {
      totalQuestions: userAnalytics.totalQuestions || 0,
      totalTime: (userAnalytics.totalTimeSpent || 0) / 60, // Convert seconds to minutes
      averageAccuracy: userAnalytics.averageAccuracy || 0,
      currentStreak: userAnalytics.currentStreak || 0,
      longestStreak: userAnalytics.longestStreak || 0,
      totalSessions: userAnalytics.totalSessions || 0,
      weeklyGrowth: this.calculateWeeklyGrowth(data.accuracyTrend || [])
    }
  }

  static transformForHeatmapData(data: any): HeatmapData[] {
    return data.heatmapData || []
  }

  static transformForTimeSpentData(data: any): TimeSpentData[] {
    const sessions = data.recentSessions || []
    
    return sessions.map((session: any) => ({
      date: new Date(session.completedAt || session.startedAt).toISOString().split('T')[0],
      timeSpent: (session.timeSpent || 0) / 60, // Convert seconds to minutes
      questionsAnswered: session.questionsCount || 0,
      efficiency: session.questionsCount > 0 ? session.questionsCount / (session.timeSpent / 60) : 0
    }))
  }

  static transformForCategoryPerformance(data: any): CategoryPerformanceData[] {
    const categoryAnalytics = data.categoryAnalytics || []
    
    return categoryAnalytics.map((cat: any) => ({
      category: cat.categoryName || 'Unknown',
      accuracy: cat.accuracy || 0,
      questionsAnswered: cat.questionsAnswered || 0,
      timeSpent: cat.timeSpent || 0,
      avgTimePerQuestion: cat.questionsAnswered > 0 ? cat.timeSpent / cat.questionsAnswered : 0,
      improvement: this.calculateCategoryImprovement(cat, data.accuracyTrend)
    }))
  }

  static transformForStrengthsWeaknesses(data: any): {
    strengths: StrengthWeaknessData[]
    weaknesses: StrengthWeaknessData[]
  } {
    const categoryAnalytics = data.categoryAnalytics || []
    
    // Sort by accuracy
    const sorted = [...categoryAnalytics].sort((a, b) => (b.accuracy || 0) - (a.accuracy || 0))
    
    return {
      strengths: sorted.slice(0, 3).map((cat: any) => ({
        category: cat.categoryName || 'Unknown',
        accuracy: cat.accuracy || 0,
        questionsAnswered: cat.questionsAnswered || 0,
        improvement: this.calculateCategoryImprovement(cat, data.accuracyTrend)
      })),
      weaknesses: sorted.slice(-3).reverse().map((cat: any) => ({
        category: cat.categoryName || 'Unknown',
        accuracy: cat.accuracy || 0,
        questionsAnswered: cat.questionsAnswered || 0,
        improvement: this.calculateCategoryImprovement(cat, data.accuracyTrend)
      }))
    }
  }

  static transformForRecentActivity(data: any): RecentActivityData[] {
    const sessions = data.recentSessions || []
    
    return sessions.map((session: any) => ({
      id: session.id,
      date: new Date(session.completedAt || session.startedAt).toISOString().split('T')[0],
      questionsAnswered: session.questionsCount || 0,
      accuracy: session.accuracy || 0,
      timeSpent: session.timeSpent || 0,
      sessionType: session.sessionType || 'FLASHCARD',
      topCategory: session.categoryName || 'Unknown'
    }))
  }

  // Helper methods
  private static calculateWeeklyGrowth(accuracyTrend: any[]): number {
    if (accuracyTrend.length < 2) return 0
    
    const recent = accuracyTrend[accuracyTrend.length - 1]
    const previous = accuracyTrend[accuracyTrend.length - 2]
    
    if (!recent || !previous) return 0
    
    return ((recent.accuracy - previous.accuracy) / previous.accuracy) * 100
  }

  private static calculateCategoryImprovement(category: any, accuracyTrend: any[]): number {
    // For now, return a random improvement value
    // In a real implementation, this would calculate improvement based on historical data
    return (Math.random() - 0.5) * 20
  }

  // Error handling wrapper
  static async safeApiCall<T>(
    apiCall: () => Promise<T>,
    fallbackData: T,
    errorMessage: string
  ): Promise<T> {
    try {
      return await apiCall()
    } catch (error) {
      console.error(`${errorMessage}:`, error)
      return fallbackData
    }
  }
}

// Helper functions for data transformation
export const formatTime = (minutes: number): string => {
  if (minutes < 1) return '<1m'
  if (minutes < 60) return `${Math.round(minutes)}m`
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = Math.round(minutes % 60)
  return `${hours}h ${remainingMinutes}m`
}

export const formatTimeSeconds = (seconds: number): string => {
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60
  return `${minutes}m ${remainingSeconds}s`
}

export const calculateAccuracy = (correct: number, total: number): number => {
  return total > 0 ? Math.round((correct / total) * 100 * 100) / 100 : 0
}

export const getGrade = (accuracy: number): string => {
  if (accuracy >= 90) return 'A'
  if (accuracy >= 80) return 'B'
  if (accuracy >= 70) return 'C'
  if (accuracy >= 60) return 'D'
  return 'F'
}

export const getAccuracyColor = (accuracy: number): string => {
  if (accuracy >= 90) return 'text-green-600'
  if (accuracy >= 80) return 'text-blue-600'
  if (accuracy >= 70) return 'text-yellow-600'
  if (accuracy >= 60) return 'text-orange-600'
  return 'text-red-600'
}

export const getStreakColor = (streak: number): string => {
  if (streak >= 7) return 'text-green-600 bg-green-50'
  if (streak >= 3) return 'text-blue-600 bg-blue-50'
  if (streak >= 1) return 'text-orange-600 bg-orange-50'
  return 'text-gray-600 bg-gray-50'
}