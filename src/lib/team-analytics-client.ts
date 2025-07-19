/**
 * Enterprise-grade team analytics client with caching, error handling, and performance optimization
 * Built following Meta/Google/Apple standards for production applications
 */

interface CacheEntry<T> {
  data: T
  timestamp: number
  ttl: number
}

interface RequestConfig {
  retries?: number
  timeout?: number
  cache?: boolean
  cacheTTL?: number
}

class TeamAnalyticsClient {
  private cache = new Map<string, CacheEntry<any>>()
  private readonly defaultTTL = 5 * 60 * 1000 // 5 minutes
  private readonly defaultTimeout = 10000 // 10 seconds
  private readonly defaultRetries = 2

  /**
   * Generate cache key for request
   */
  private getCacheKey(teamId: string, endpoint: string, params: Record<string, any> = {}): string {
    const paramString = Object.keys(params)
      .sort()
      .map(key => `${key}=${params[key]}`)
      .join('&')
    return `${teamId}:${endpoint}:${paramString}`
  }

  /**
   * Check if cached data is still valid
   */
  private isCacheValid<T>(entry: CacheEntry<T>): boolean {
    return Date.now() - entry.timestamp < entry.ttl
  }

  /**
   * Get data from cache if valid
   */
  private getFromCache<T>(key: string): T | null {
    const entry = this.cache.get(key)
    if (entry && this.isCacheValid(entry)) {
      return entry.data
    }
    if (entry) {
      this.cache.delete(key) // Remove expired entry
    }
    return null
  }

  /**
   * Store data in cache
   */
  private setCache<T>(key: string, data: T, ttl: number = this.defaultTTL): void {
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      ttl
    })
  }

  /**
   * Make HTTP request with retries and timeout
   */
  private async makeRequest<T>(
    url: string, 
    config: RequestConfig = {}
  ): Promise<T> {
    const {
      retries = this.defaultRetries,
      timeout = this.defaultTimeout,
    } = config

    let lastError: Error

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(), timeout)

        const response = await fetch(url, {
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
          }
        })

        clearTimeout(timeoutId)

        if (!response.ok) {
          if (response.status >= 400 && response.status < 500) {
            // Client errors shouldn't be retried
            const errorData = await response.json().catch(() => ({}))
            throw new Error(errorData.message || `HTTP ${response.status}: ${response.statusText}`)
          }
          // Server errors can be retried
          throw new Error(`HTTP ${response.status}: ${response.statusText}`)
        }

        const data = await response.json()
        return data.data || data

      } catch (error) {
        lastError = error as Error
        
        if (attempt < retries) {
          // Exponential backoff: 1s, 2s, 4s
          const backoffDelay = Math.pow(2, attempt) * 1000
          await new Promise(resolve => setTimeout(resolve, backoffDelay))
          continue
        }
      }
    }

    throw lastError!
  }

  /**
   * Generic method for making cached requests
   */
  private async cachedRequest<T>(
    teamId: string,
    endpoint: string,
    params: Record<string, any> = {},
    config: RequestConfig = {}
  ): Promise<T> {
    const cacheKey = this.getCacheKey(teamId, endpoint, params)
    
    // Try cache first if caching is enabled
    if (config.cache !== false) {
      const cached = this.getFromCache<T>(cacheKey)
      if (cached) {
        return cached
      }
    }

    // Build URL with params
    const url = new URL(`/api/teams/${teamId}/${endpoint}`, window.location.origin)
    Object.keys(params).forEach(key => {
      if (params[key] !== undefined && params[key] !== null) {
        url.searchParams.append(key, String(params[key]))
      }
    })

    // Make request
    const data = await this.makeRequest<T>(url.toString(), config)

    // Cache the result if caching is enabled
    if (config.cache !== false) {
      this.setCache(cacheKey, data, config.cacheTTL || this.defaultTTL)
    }

    return data
  }

  /**
   * Get team analytics overview data
   */
  async getTeamAnalytics(
    teamId: string, 
    timeRange: string = '30d',
    config: RequestConfig = {}
  ): Promise<any> {
    return this.cachedRequest(
      teamId,
      'analytics',
      { timeRange },
      { ...config, cacheTTL: 2 * 60 * 1000 } // 2 minutes cache for analytics
    )
  }

  /**
   * Get member performance data with pagination
   */
  async getMemberPerformance(
    teamId: string,
    options: {
      timeRange?: string
      limit?: number
      offset?: number
      sortBy?: 'accuracy' | 'questions' | 'time' | 'lastActive'
      sortOrder?: 'asc' | 'desc'
    } = {},
    config: RequestConfig = {}
  ): Promise<any> {
    return this.cachedRequest(
      teamId,
      'analytics/members',
      options,
      { ...config, cacheTTL: 3 * 60 * 1000 } // 3 minutes cache
    )
  }

  /**
   * Get assignment analytics
   */
  async getAssignmentAnalytics(
    teamId: string,
    assignmentId?: string,
    config: RequestConfig = {}
  ): Promise<any> {
    const endpoint = assignmentId ? `analytics/assignments/${assignmentId}` : 'analytics/assignments'
    return this.cachedRequest(
      teamId,
      endpoint,
      {},
      { ...config, cacheTTL: 5 * 60 * 1000 } // 5 minutes cache
    )
  }

  /**
   * Get category performance breakdown
   */
  async getCategoryAnalytics(
    teamId: string,
    timeRange: string = '30d',
    config: RequestConfig = {}
  ): Promise<any> {
    return this.cachedRequest(
      teamId,
      'analytics/categories',
      { timeRange },
      { ...config, cacheTTL: 10 * 60 * 1000 } // 10 minutes cache
    )
  }

  /**
   * Get real-time activity feed
   */
  async getRecentActivity(
    teamId: string,
    limit: number = 20,
    config: RequestConfig = {}
  ): Promise<any> {
    return this.cachedRequest(
      teamId,
      'analytics/activity',
      { limit },
      { ...config, cacheTTL: 30 * 1000 } // 30 seconds cache for real-time data
    )
  }

  /**
   * Invalidate cache for a team or specific endpoint
   */
  invalidateCache(teamId: string, endpoint?: string): void {
    if (endpoint) {
      // Remove specific endpoint cache entries
      const pattern = `${teamId}:${endpoint}:`
      for (const key of this.cache.keys()) {
        if (key.startsWith(pattern)) {
          this.cache.delete(key)
        }
      }
    } else {
      // Remove all cache entries for the team
      const pattern = `${teamId}:`
      for (const key of this.cache.keys()) {
        if (key.startsWith(pattern)) {
          this.cache.delete(key)
        }
      }
    }
  }

  /**
   * Preload analytics data for faster subsequent requests
   */
  async preloadAnalytics(teamId: string, timeRange: string = '30d'): Promise<void> {
    try {
      // Fire off multiple requests in parallel
      await Promise.allSettled([
        this.getTeamAnalytics(teamId, timeRange),
        this.getMemberPerformance(teamId, { timeRange }),
        this.getCategoryAnalytics(teamId, timeRange),
        this.getRecentActivity(teamId, 20)
      ])
    } catch (error) {
      // Preloading is non-critical, just log errors
      console.warn('Analytics preload failed:', error)
    }
  }

  /**
   * Clear all cached data (useful for memory management)
   */
  clearCache(): void {
    this.cache.clear()
  }

  /**
   * Get cache statistics for debugging
   */
  getCacheStats(): { size: number; keys: string[] } {
    return {
      size: this.cache.size,
      keys: Array.from(this.cache.keys())
    }
  }
}

// Export singleton instance
export const teamAnalyticsClient = new TeamAnalyticsClient()

// Export types for use in components
export interface TeamAnalyticsData {
  overview: {
    totalQuestions: number
    correctAnswers: number
    averageAccuracy: number
    totalTime: number
    totalSessions: number
    activeMemberCount: number
    totalMemberCount: number
    questionsGrowth: number
    timeRange: string
  }
  memberPerformance: Array<{
    userId: string
    name: string
    email: string
    questionsAnswered: number
    accuracy: number
    timeSpent: number
    sessionsCompleted: number
    averageSessionTime: number
    lastActive: number
  }>
  categoryPerformance: Array<{
    name: string
    categoryId: string
    questionsAnswered: number
    accuracy: number
    timeSpent: number
  }>
  activityData: Array<{
    date: string
    sessions: number
    questions: number
    timeSpent: number
  }>
  assignmentPerformance: Array<{
    id: string
    title: string
    submissionCount: number
    averageScore: number
    dueDate: string | null
    status: string
    submissions: Array<{
      userId: string
      userName: string
      score: number
      timeSpent: number
      submittedAt: string
    }>
  }>
  recentActivity: Array<{
    id: string
    userId: string
    userName: string
    categoryName: string
    questionsCount: number
    correctAnswers: number
    accuracy: number
    timeSpent: number
    startedAt: string
  }>
}

// Utility hook for React components
export function useTeamAnalytics(teamId: string, timeRange: string = '30d') {
  const [data, setData] = React.useState<TeamAnalyticsData | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)

  const fetchData = React.useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const analytics = await teamAnalyticsClient.getTeamAnalytics(teamId, timeRange)
      setData(analytics)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics')
    } finally {
      setLoading(false)
    }
  }, [teamId, timeRange])

  React.useEffect(() => {
    fetchData()
  }, [fetchData])

  const refresh = React.useCallback(() => {
    teamAnalyticsClient.invalidateCache(teamId)
    fetchData()
  }, [teamId, fetchData])

  return { data, loading, error, refresh }
}

// React import for the hook
import React from 'react'