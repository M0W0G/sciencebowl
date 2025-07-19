'use client'

import { useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { BarChart3, TrendingUp, Users, Award } from 'lucide-react'

interface TeamMember {
  userId: string
  name: string
  email: string
  questionsAnswered: number
  accuracy: number
  timeSpent: number
  sessionsCompleted: number
  averageSessionTime: number
  lastActive: number
}

interface TeamPerformanceChartProps {
  members: TeamMember[]
  timeRange: string
}

export function TeamPerformanceChart({ members, timeRange }: TeamPerformanceChartProps) {
  const performanceData = useMemo(() => {
    if (!members || members.length === 0) return null

    // Calculate team averages
    const totalQuestions = members.reduce((sum, m) => sum + m.questionsAnswered, 0)
    const avgAccuracy = members.reduce((sum, m) => sum + m.accuracy, 0) / members.length
    const avgTimeSpent = members.reduce((sum, m) => sum + m.timeSpent, 0) / members.length
    const avgSessions = members.reduce((sum, m) => sum + m.sessionsCompleted, 0) / members.length

    // Sort members by performance score (weighted combination of factors)
    const rankedMembers = members
      .map(member => ({
        ...member,
        performanceScore: (
          (member.accuracy * 0.4) + // 40% accuracy
          (Math.min(member.questionsAnswered / 100, 1) * 100 * 0.3) + // 30% question volume (capped)
          (Math.min(member.sessionsCompleted / 10, 1) * 100 * 0.2) + // 20% consistency
          (member.timeSpent > 0 ? Math.min(member.timeSpent / (60 * 10), 1) * 100 * 0.1 : 0) // 10% engagement
        )
      }))
      .sort((a, b) => b.performanceScore - a.performanceScore)

    // Group members into performance tiers
    const topPerformers = rankedMembers.slice(0, Math.max(1, Math.ceil(rankedMembers.length * 0.3)))
    const strugglers = rankedMembers.slice(-Math.max(1, Math.ceil(rankedMembers.length * 0.3)))
    const middle = rankedMembers.slice(
      topPerformers.length, 
      rankedMembers.length - strugglers.length
    )

    return {
      totalQuestions,
      avgAccuracy,
      avgTimeSpent,
      avgSessions,
      rankedMembers,
      topPerformers,
      strugglers,
      middle,
      activeMemberCount: members.filter(m => m.sessionsCompleted > 0).length,
      totalMemberCount: members.length
    }
  }, [members])

  if (!performanceData) {
    return (
      <Card>
        <CardContent className="py-8">
          <p className="text-center text-gray-500">No performance data available</p>
        </CardContent>
      </Card>
    )
  }

  const getAccuracyColor = (accuracy: number): string => {
    if (accuracy >= 80) return 'text-green-600 bg-green-50'
    if (accuracy >= 70) return 'text-blue-600 bg-blue-50'
    if (accuracy >= 60) return 'text-orange-600 bg-orange-50'
    return 'text-red-600 bg-red-50'
  }

  const getPerformanceTier = (score: number): { label: string; color: string } => {
    if (score >= 80) return { label: 'Excellent', color: 'bg-green-100 text-green-800' }
    if (score >= 65) return { label: 'Good', color: 'bg-blue-100 text-blue-800' }
    if (score >= 50) return { label: 'Average', color: 'bg-orange-100 text-orange-800' }
    return { label: 'Needs Support', color: 'bg-red-100 text-red-800' }
  }

  const formatTime = (minutes: number): string => {
    if (minutes < 60) return `${Math.round(minutes)}m`
    const hours = Math.floor(minutes / 60)
    const remainingMinutes = Math.round(minutes % 60)
    return `${hours}h ${remainingMinutes}m`
  }

  const getRelativeTime = (timestamp: number): string => {
    if (timestamp === 0) return 'Never'
    const now = Date.now()
    const diff = now - timestamp
    const days = Math.floor(diff / (1000 * 60 * 60 * 24))
    const hours = Math.floor(diff / (1000 * 60 * 60))
    
    if (days > 7) return `${days}d ago`
    if (days > 0) return `${days}d ago`
    if (hours > 0) return `${hours}h ago`
    return 'Recently'
  }

  return (
    <div className="space-y-6">
      {/* Team Overview Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Engagement Rate</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {Math.round((performanceData.activeMemberCount / performanceData.totalMemberCount) * 100)}%
            </div>
            <p className="text-xs text-muted-foreground">
              {performanceData.activeMemberCount} of {performanceData.totalMemberCount} active
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Accuracy</CardTitle>
            <Award className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${getAccuracyColor(performanceData.avgAccuracy).split(' ')[0]}`}>
              {performanceData.avgAccuracy.toFixed(1)}%
            </div>
            <p className="text-xs text-muted-foreground">
              Team average
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Top Performers</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {performanceData.topPerformers.length}
            </div>
            <p className="text-xs text-muted-foreground">
              Students excelling
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Need Support</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">
              {performanceData.strugglers.filter(s => s.performanceScore < 50).length}
            </div>
            <p className="text-xs text-muted-foreground">
              Students struggling
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Performance Distribution */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5" />
            Performance Distribution
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Top Performers Section */}
            {performanceData.topPerformers.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                  <h4 className="font-medium text-green-700">Top Performers ({performanceData.topPerformers.length})</h4>
                </div>
                <div className="grid gap-2">
                  {performanceData.topPerformers.slice(0, 5).map((member, index) => (
                    <div key={member.userId} className="flex items-center justify-between p-3 bg-green-50 rounded-lg border border-green-200">
                      <div className="flex items-center gap-3">
                        <div className="flex items-center justify-center w-6 h-6 bg-green-500 text-white text-xs font-bold rounded-full">
                          {index + 1}
                        </div>
                        <div>
                          <p className="font-medium text-sm">{member.name}</p>
                          <p className="text-xs text-gray-600">
                            {member.questionsAnswered} questions • {member.sessionsCompleted} sessions
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-green-700">{member.accuracy.toFixed(1)}%</p>
                        <p className="text-xs text-gray-500">{getRelativeTime(member.lastActive)}</p>
                      </div>
                    </div>
                  ))}
                  {performanceData.topPerformers.length > 5 && (
                    <p className="text-xs text-gray-500 text-center">
                      +{performanceData.topPerformers.length - 5} more top performers
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Struggling Students Section */}
            {performanceData.strugglers.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                  <h4 className="font-medium text-red-700">Students Needing Support ({performanceData.strugglers.length})</h4>
                </div>
                <div className="grid gap-2">
                  {performanceData.strugglers.slice(0, 5).map((member) => (
                    <div key={member.userId} className="flex items-center justify-between p-3 bg-red-50 rounded-lg border border-red-200">
                      <div>
                        <p className="font-medium text-sm">{member.name}</p>
                        <p className="text-xs text-gray-600">
                          {member.questionsAnswered} questions • {member.sessionsCompleted} sessions
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-red-700">{member.accuracy.toFixed(1)}%</p>
                        <Badge className={getPerformanceTier(member.performanceScore).color}>
                          {getPerformanceTier(member.performanceScore).label}
                        </Badge>
                      </div>
                    </div>
                  ))}
                  {performanceData.strugglers.length > 5 && (
                    <p className="text-xs text-gray-500 text-center">
                      +{performanceData.strugglers.length - 5} more students need support
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Middle Performers */}
            {performanceData.middle.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                  <h4 className="font-medium text-blue-700">Steady Progress ({performanceData.middle.length})</h4>
                </div>
                <div className="space-y-2">
                  {performanceData.middle.slice(0, 3).map((member) => (
                    <div key={member.userId} className="flex items-center justify-between p-2 bg-blue-50 rounded border border-blue-200">
                      <div>
                        <p className="font-medium text-sm">{member.name}</p>
                        <p className="text-xs text-gray-600">
                          {member.questionsAnswered} questions • {member.accuracy.toFixed(1)}% accuracy
                        </p>
                      </div>
                      <p className="text-xs text-gray-500">{getRelativeTime(member.lastActive)}</p>
                    </div>
                  ))}
                  {performanceData.middle.length > 3 && (
                    <p className="text-xs text-gray-500 text-center">
                      +{performanceData.middle.length - 3} more students making steady progress
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Detailed Member List */}
      <Card>
        <CardHeader>
          <CardTitle>All Members Performance</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {performanceData.rankedMembers.map((member, index) => (
              <div key={member.userId} className="flex flex-col md:flex-row md:items-center justify-between p-4 border rounded-lg hover:bg-gray-50">
                <div className="flex items-center gap-3 flex-1">
                  <div className="flex items-center justify-center w-8 h-8 bg-gray-100 text-gray-600 text-sm font-bold rounded-full">
                    {index + 1}
                  </div>
                  <div className="flex-1">
                    <h4 className="font-medium">{member.name}</h4>
                    <div className="flex flex-wrap gap-4 text-sm text-gray-600 mt-1">
                      <span>{member.questionsAnswered} questions</span>
                      <span>{member.sessionsCompleted} sessions</span>
                      <span>{formatTime(member.timeSpent)}</span>
                      <span>Last: {getRelativeTime(member.lastActive)}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-4 mt-3 md:mt-0">
                  <div className="text-right">
                    <div className={`text-lg font-bold ${getAccuracyColor(member.accuracy).split(' ')[0]}`}>
                      {member.accuracy.toFixed(1)}%
                    </div>
                    <div className="text-xs text-gray-500">accuracy</div>
                  </div>
                  <div className="w-20">
                    <Progress value={member.accuracy} className="h-2" />
                  </div>
                  <Badge className={getPerformanceTier(member.performanceScore).color}>
                    {getPerformanceTier(member.performanceScore).label}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}