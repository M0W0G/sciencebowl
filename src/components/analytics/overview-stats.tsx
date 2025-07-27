'use client'

import { useState, useEffect } from 'react'
import { getAnalyticsData } from '@/lib/analytics-data'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { 
  Target, 
  Clock, 
  TrendingUp, 
  TrendingDown,
  Award,
  Calendar,
  BarChart3,
  Flame,
  CheckCircle
} from 'lucide-react'

interface OverviewStatsProps {
  timeRange: string
  userId?: string
}

export function OverviewStats({ timeRange, userId }: OverviewStatsProps) {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true)
        setError(null)
        const analyticsData = await getAnalyticsData(timeRange, userId)
        setData(analyticsData)
      } catch (error) {
        console.error('Error loading analytics data:', error)
        setError('Failed to load analytics data')
        // Set default data if loading fails
        setData({
          overviewStats: {
            totalQuestions: 0,
            totalTime: 0,
            averageAccuracy: 0,
            currentStreak: 0,
            longestStreak: 0,
            totalSessions: 0,
            weeklyGrowth: 0
          }
        })
      } finally {
        setLoading(false)
      }
    }
    
    loadData()
  }, [timeRange, userId])

  if (loading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-32 bg-gray-200 animate-pulse rounded-lg"></div>
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <div className="grid grid-cols-1 gap-4">
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-center">
          <p className="text-red-600 text-sm">{error}</p>
          <p className="text-red-500 text-xs mt-1">Showing default values</p>
        </div>
      </div>
    )
  }

  if (!data) return null

  const { overviewStats } = data
  const isDummyData = data.isDummyData || false

  const formatTime = (minutes: number) => {
    if (minutes < 60) return `${Math.round(minutes)}m`
    const hours = Math.floor(minutes / 60)
    const remainingMinutes = Math.round(minutes % 60)
    return `${hours}h ${remainingMinutes}m`
  }

  const getStreakColor = (streak: number) => {
    if (streak >= 7) return 'text-green-600 bg-green-50'
    if (streak >= 3) return 'text-blue-600 bg-blue-50'
    if (streak >= 1) return 'text-orange-600 bg-orange-50'
    return 'text-gray-600 bg-gray-50'
  }

  const getGrowthIcon = (growth: number) => {
    if (growth > 0) return <TrendingUp className="w-4 h-4 text-green-600" />
    if (growth < 0) return <TrendingDown className="w-4 h-4 text-red-600" />
    return <div className="w-4 h-4" />
  }

  const getGrowthColor = (growth: number) => {
    if (growth > 0) return 'text-green-600'
    if (growth < 0) return 'text-red-600'
    return 'text-gray-600'
  }

  const accuracyColor = overviewStats.averageAccuracy >= 80 ? 'text-green-600' : 
                       overviewStats.averageAccuracy >= 70 ? 'text-blue-600' : 
                       overviewStats.averageAccuracy >= 60 ? 'text-orange-600' : 'text-red-600'

  return (
    <div className="space-y-4">
      {isDummyData && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-center">
          <p className="text-yellow-800 text-sm font-medium">📊 Demo Data</p>
          <p className="text-yellow-600 text-xs">Complete practice sessions to see your real analytics</p>
        </div>
      )}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {/* Total Questions */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Questions</CardTitle>
          <Target className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{overviewStats.totalQuestions.toLocaleString()}</div>
          <div className="flex items-center pt-1">
            <Badge variant="secondary" className="text-xs">
              {overviewStats.totalSessions} sessions
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* Average Accuracy */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Average Accuracy</CardTitle>
          <CheckCircle className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className={`text-2xl font-bold ${accuracyColor}`}>
            {overviewStats.averageAccuracy.toFixed(1)}%
          </div>
          <div className="mt-2">
            <Progress value={overviewStats.averageAccuracy} className="h-2" />
          </div>
        </CardContent>
      </Card>

      {/* Current Streak */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Current Streak</CardTitle>
          <Flame className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{overviewStats.currentStreak}</div>
          <div className="flex items-center justify-between pt-1">
            <Badge className={getStreakColor(overviewStats.currentStreak)}>
              {overviewStats.currentStreak === 0 ? 'No streak' :
               overviewStats.currentStreak === 1 ? '1 day' :
               `${overviewStats.currentStreak} days`}
            </Badge>
            <span className="text-xs text-gray-500">
              Best: {overviewStats.longestStreak}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Total Time */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Time</CardTitle>
          <Clock className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{formatTime(overviewStats.totalTime)}</div>
          <div className="flex items-center pt-1">
            <span className="text-xs text-gray-500">
              {overviewStats.totalSessions > 0 
                ? `${formatTime(overviewStats.totalTime / overviewStats.totalSessions)} avg/session`
                : 'No sessions yet'
              }
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Weekly Growth */}
      <Card className="col-span-2 md:col-span-2">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Weekly Growth</CardTitle>
          <BarChart3 className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="flex items-center space-x-2">
            {getGrowthIcon(overviewStats.weeklyGrowth)}
            <div className={`text-xl md:text-2xl font-bold ${getGrowthColor(overviewStats.weeklyGrowth)}`}>
              {overviewStats.weeklyGrowth > 0 ? '+' : ''}
              {overviewStats.weeklyGrowth.toFixed(1)}%
            </div>
          </div>
          <div className="text-xs text-gray-500 mt-1">
            {overviewStats.weeklyGrowth > 0 ? 'Improvement' : 
             overviewStats.weeklyGrowth < 0 ? 'Decline' : 'No change'} compared to last week
          </div>
        </CardContent>
      </Card>

      {/* Performance Summary */}
      <Card className="col-span-2 md:col-span-2">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Performance Summary</CardTitle>
          <Award className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs md:text-sm">Questions per session</span>
              <span className="font-medium text-sm md:text-base">
                {overviewStats.totalSessions > 0 
                  ? Math.round(overviewStats.totalQuestions / overviewStats.totalSessions)
                  : 0
                }
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs md:text-sm">Time per question</span>
              <span className="font-medium text-sm md:text-base">
                {overviewStats.totalQuestions > 0 
                  ? formatTime(overviewStats.totalTime / overviewStats.totalQuestions)
                  : '0m'
                }
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs md:text-sm">Session frequency</span>
              <span className="font-medium text-sm md:text-base">
                {(() => {
                  // Calculate based on time range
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
                  
                  if (timeRange === 'today') {
                    return `${overviewStats.totalSessions} today`
                  }
                  
                  const days = getDaysFromTimeRange(timeRange)
                  const actualDays = Math.min(days, 365) // Cap for calculation
                  const sessionsPerWeek = actualDays >= 7 ? (overviewStats.totalSessions / actualDays) * 7 : overviewStats.totalSessions
                  return `${sessionsPerWeek.toFixed(1)} sessions/week`
                })()}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
      </div>
    </div>
  )
}