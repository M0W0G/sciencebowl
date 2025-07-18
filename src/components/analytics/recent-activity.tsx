'use client'

import { useState, useEffect } from 'react'
import { getRecentActivity } from '@/lib/analytics-data'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { 
  Clock, 
  Target, 
  Calendar,
  Play,
  BookOpen,
  Timer,
  Brain,
  TrendingUp,
  ArrowRight
} from 'lucide-react'

interface RecentActivityProps {
  timeRange: string
}

export function RecentActivity({ timeRange }: RecentActivityProps) {
  const [activities, setActivities] = useState<any[]>([])

  useEffect(() => {
    const loadData = async () => {
      try {
        const recentData = await getRecentActivity(timeRange)
        setActivities(Array.isArray(recentData) ? recentData : [])
      } catch (error) {
        console.error('Error loading recent activity data:', error)
        setActivities([])
      }
    }
    
    loadData()
  }, [timeRange])

  const formatTime = (minutes: number) => {
    if (minutes < 60) return `${Math.round(minutes)}m`
    const hours = Math.floor(minutes / 60)
    const remainingMinutes = Math.round(minutes % 60)
    return `${hours}h ${remainingMinutes}m`
  }

  const getSessionTypeIcon = (type: string) => {
    switch (type) {
      case 'FLASHCARD': return <BookOpen className="w-4 h-4" />
      case 'TIMED': return <Timer className="w-4 h-4" />
      case 'ADAPTIVE': return <Brain className="w-4 h-4" />
      default: return <Play className="w-4 h-4" />
    }
  }

  const getSessionTypeColor = (type: string) => {
    switch (type) {
      case 'FLASHCARD': return 'bg-blue-100 text-blue-800'
      case 'TIMED': return 'bg-orange-100 text-orange-800'
      case 'ADAPTIVE': return 'bg-purple-100 text-purple-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getAccuracyColor = (accuracy: number) => {
    if (accuracy >= 90) return 'text-green-600'
    if (accuracy >= 80) return 'text-blue-600'
    if (accuracy >= 70) return 'text-orange-600'
    return 'text-red-600'
  }

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    const today = new Date()
    const yesterday = new Date(today)
    yesterday.setDate(today.getDate() - 1)
    
    if (date.toDateString() === today.toDateString()) {
      return 'Today'
    } else if (date.toDateString() === yesterday.toDateString()) {
      return 'Yesterday'
    } else {
      return date.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric',
        year: date.getFullYear() !== today.getFullYear() ? 'numeric' : undefined
      })
    }
  }

  const totalSessions = activities.length
  const totalQuestions = activities.reduce((sum, a) => sum + a.questionsAnswered, 0)
  const avgAccuracy = activities.length > 0 ? 
    activities.reduce((sum, a) => sum + a.accuracy, 0) / activities.length : 0

  if (activities.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            Recent Activity
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-gray-500">
            <Calendar className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <p className="text-sm">No recent activity</p>
            <p className="text-xs text-gray-400 mt-1">
              Start a practice session to see your activity here
            </p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calendar className="w-5 h-5" />
          Recent Activity
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Summary Stats */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="text-center p-3 bg-blue-50 rounded-lg">
            <div className="text-lg font-bold text-blue-700">{totalSessions}</div>
            <div className="text-xs text-blue-600">Recent sessions</div>
          </div>
          <div className="text-center p-3 bg-green-50 rounded-lg">
            <div className="text-lg font-bold text-green-700">{totalQuestions}</div>
            <div className="text-xs text-green-600">Questions answered</div>
          </div>
          <div className="text-center p-3 bg-purple-50 rounded-lg">
            <div className="text-lg font-bold text-purple-700">{avgAccuracy.toFixed(1)}%</div>
            <div className="text-xs text-purple-600">Average accuracy</div>
          </div>
        </div>

        {/* Activity List */}
        <div className="space-y-3">
          {activities.map((activity) => (
            <div key={activity.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
              <div className="flex items-center space-x-3">
                <div className="flex items-center space-x-2">
                  {getSessionTypeIcon(activity.sessionType)}
                  <div>
                    <div className="font-medium text-sm">{formatDate(activity.date)}</div>
                    <div className="text-xs text-gray-500">{activity.topCategory}</div>
                  </div>
                </div>
                
                <Badge className={`${getSessionTypeColor(activity.sessionType)} text-xs`}>
                  {activity.sessionType.toLowerCase()}
                </Badge>
              </div>
              
              <div className="flex items-center space-x-4 text-sm">
                <div className="text-center">
                  <div className="font-medium">{activity.questionsAnswered}</div>
                  <div className="text-xs text-gray-500">questions</div>
                </div>
                
                <div className="text-center">
                  <div className={`font-medium ${getAccuracyColor(activity.accuracy)}`}>
                    {activity.accuracy.toFixed(1)}%
                  </div>
                  <div className="text-xs text-gray-500">accuracy</div>
                </div>
                
                <div className="text-center">
                  <div className="font-medium">{formatTime(activity.timeSpent)}</div>
                  <div className="text-xs text-gray-500">time</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* View More */}
        <div className="mt-6 text-center">
          <Button variant="outline" size="sm" className="w-full">
            <TrendingUp className="w-4 h-4 mr-2" />
            View Detailed Analytics
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}