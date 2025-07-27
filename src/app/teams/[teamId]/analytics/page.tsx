'use client'

import { useState, useEffect, use } from 'react'
import { useRouter } from 'next/navigation'
import { useTeamAnalytics } from '@/lib/team-analytics-client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Progress } from '@/components/ui/progress'
import { TeamPerformanceChart } from '@/components/analytics/team-performance-chart'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { 
  BarChart3, 
  TrendingUp, 
  TrendingDown,
  Clock, 
  Target, 
  Users,
  Award,
  Calendar,
  ChevronLeft,
  Activity,
  BookOpen,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  User
} from 'lucide-react'

// Import personal analytics components
import { PracticeHeatmap } from '@/components/analytics/practice-heatmap'
import { TimeSpentChart } from '@/components/analytics/time-spent-chart'
import { CategoryPerformanceChart } from '@/components/analytics/category-performance-chart'
import { StrengthsWeaknesses } from '@/components/analytics/strengths-weaknesses'
import { OverviewStats } from '@/components/analytics/overview-stats'
import { RecentActivity } from '@/components/analytics/recent-activity'
import { Brain } from 'lucide-react'

interface TeamAnalytics {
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

export default function TeamAnalyticsPage({ params }: { params: Promise<{ teamId: string }> }) {
  const router = useRouter()
  const resolvedParams = use(params)
  const [timeRange, setTimeRange] = useState('30d')
  const [activeTab, setActiveTab] = useState('overview')
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null)
  
  // Use optimized analytics client with caching
  const { data: analytics, loading, error, refresh } = useTeamAnalytics(resolvedParams.teamId, timeRange)

  const formatTime = (minutes: number): string => {
    if (minutes < 60) return `${Math.round(minutes)}m`
    const hours = Math.floor(minutes / 60)
    const remainingMinutes = Math.round(minutes % 60)
    return `${hours}h ${remainingMinutes}m`
  }

  const getAccuracyColor = (accuracy: number): string => {
    if (accuracy >= 80) return 'text-green-600'
    if (accuracy >= 70) return 'text-blue-600'
    if (accuracy >= 60) return 'text-orange-600'
    return 'text-red-600'
  }

  const getGrowthIcon = (growth: number) => {
    if (growth > 0) return <TrendingUp className="w-4 h-4 text-green-600" />
    if (growth < 0) return <TrendingDown className="w-4 h-4 text-red-600" />
    return <div className="w-4 h-4" />
  }

  const getGrowthColor = (growth: number): string => {
    if (growth > 0) return 'text-green-600'
    if (growth < 0) return 'text-red-600'
    return 'text-gray-600'
  }

  const getRelativeTime = (timestamp: number): string => {
    const now = Date.now()
    const diff = now - timestamp
    const days = Math.floor(diff / (1000 * 60 * 60 * 24))
    const hours = Math.floor(diff / (1000 * 60 * 60))
    
    if (days > 0) return `${days}d ago`
    if (hours > 0) return `${hours}h ago`
    return 'Recently'
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-center min-h-64">
            <div className="flex items-center gap-2">
              <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
              <span className="text-lg text-gray-600">Loading team analytics...</span>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (error || !analytics) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <AlertCircle className="w-12 h-12 text-red-500 mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Error</h3>
              <p className="text-gray-600 mb-6">{error}</p>
              <div className="flex gap-3">
                <Button onClick={() => router.back()} variant="outline">
                  Back to Team
                </Button>
                <Button onClick={refresh}>
                  Try Again
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 py-4 md:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-6 md:mb-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                onClick={() => router.back()}
                className="flex items-center gap-2"
              >
                <ChevronLeft className="w-4 h-4" />
                Back
              </Button>
              <BarChart3 className="w-6 md:w-8 h-6 md:h-8 text-blue-600" />
              <div>
                <h1 className="text-xl md:text-3xl font-bold text-gray-900">Team Analytics</h1>
                <p className="text-sm md:text-base text-gray-600">Monitor team progress and performance</p>
              </div>
            </div>
            
            {/* Time Range Selector and Refresh */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <span className="text-sm text-gray-600 hidden sm:block">Time Range:</span>
              <div className="flex items-center gap-2">
                <div className="grid grid-cols-2 sm:flex rounded-lg border border-gray-200 bg-white p-1">
                  {[
                    { value: '7d', label: '7 days' },
                    { value: '30d', label: '30 days' },
                    { value: '90d', label: '90 days' },
                    { value: '1y', label: '1 year' }
                  ].map(option => (
                    <Button
                      key={option.value}
                      variant={timeRange === option.value ? 'default' : 'ghost'}
                      size="sm"
                      onClick={() => setTimeRange(option.value)}
                      className="text-xs md:text-sm"
                    >
                      {option.label}
                    </Button>
                  ))}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={refresh}
                  disabled={loading}
                  className="flex items-center gap-1"
                >
                  <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">Refresh</span>
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Overview Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-6 mb-6 md:mb-8">
          {/* Total Questions */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs md:text-sm font-medium">Total Questions</CardTitle>
              <Target className="h-3 md:h-4 w-3 md:w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-lg md:text-2xl font-bold">{analytics.overview.totalQuestions.toLocaleString()}</div>
              <div className="flex items-center pt-1">
                <Badge variant="secondary" className="text-xs">
                  {analytics.overview.totalSessions} sessions
                </Badge>
              </div>
            </CardContent>
          </Card>

          {/* Average Accuracy */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs md:text-sm font-medium">Team Accuracy</CardTitle>
              <CheckCircle className="h-3 md:h-4 w-3 md:w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className={`text-lg md:text-2xl font-bold ${getAccuracyColor(analytics.overview.averageAccuracy)}`}>
                {analytics.overview.averageAccuracy.toFixed(1)}%
              </div>
              <div className="mt-2">
                <Progress value={analytics.overview.averageAccuracy} className="h-1 md:h-2" />
              </div>
            </CardContent>
          </Card>

          {/* Active Members */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs md:text-sm font-medium">Active Members</CardTitle>
              <Users className="h-3 md:h-4 w-3 md:w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-lg md:text-2xl font-bold">
                {analytics.overview.activeMemberCount}/{analytics.overview.totalMemberCount}
              </div>
              <div className="mt-2">
                <Progress 
                  value={(analytics.overview.activeMemberCount / analytics.overview.totalMemberCount) * 100} 
                  className="h-1 md:h-2" 
                />
              </div>
            </CardContent>
          </Card>

          {/* Total Time */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs md:text-sm font-medium">Total Time</CardTitle>
              <Clock className="h-3 md:h-4 w-3 md:w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-lg md:text-2xl font-bold">{formatTime(analytics.overview.totalTime)}</div>
              <div className="flex items-center pt-1">
                <span className="text-xs text-gray-500">
                  {formatTime(analytics.overview.totalTime / analytics.overview.totalSessions)} avg/session
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Growth Indicator */}
        <Card className="mb-6 md:mb-8">
          <CardContent className="py-4">
            <div className="flex items-center justify-center gap-4">
              <div className="flex items-center gap-2">
                {getGrowthIcon(analytics.overview.questionsGrowth)}
                <span className={`text-sm md:text-base font-medium ${getGrowthColor(analytics.overview.questionsGrowth)}`}>
                  {analytics.overview.questionsGrowth > 0 ? '+' : ''}
                  {analytics.overview.questionsGrowth.toFixed(1)}% questions
                </span>
              </div>
              <span className="text-xs md:text-sm text-gray-500">
                compared to previous {timeRange === '7d' ? '7 days' : timeRange === '30d' ? '30 days' : timeRange === '90d' ? '90 days' : 'year'}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Tabs for detailed views */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid w-full grid-cols-2 md:grid-cols-5">
            <TabsTrigger value="overview" className="text-xs md:text-sm">Members</TabsTrigger>
            <TabsTrigger value="categories" className="text-xs md:text-sm">Categories</TabsTrigger>
            <TabsTrigger value="assignments" className="text-xs md:text-sm">Assignments</TabsTrigger>
            <TabsTrigger value="activity" className="text-xs md:text-sm">Activity</TabsTrigger>
            <TabsTrigger value="member-analytics" className="text-xs md:text-sm">Member Analytics</TabsTrigger>
          </TabsList>

          {/* Member Performance Tab */}
          <TabsContent value="overview" className="space-y-4">
            {analytics.memberPerformance.length === 0 ? (
              <Card>
                <CardContent className="py-8">
                  <p className="text-center text-gray-500">No member activity in selected time range</p>
                </CardContent>
              </Card>
            ) : (
              <TeamPerformanceChart 
                members={analytics.memberPerformance} 
                timeRange={timeRange} 
              />
            )}
          </TabsContent>

          {/* Category Performance Tab */}
          <TabsContent value="categories" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BookOpen className="w-5 h-5" />
                  Category Performance
                </CardTitle>
              </CardHeader>
              <CardContent>
                {analytics.categoryPerformance.length === 0 ? (
                  <p className="text-center text-gray-500 py-8">No category data in selected time range</p>
                ) : (
                  <div className="space-y-3">
                    {analytics.categoryPerformance.map((category) => (
                      <div key={category.categoryId} className="flex flex-col md:flex-row md:items-center justify-between p-3 md:p-4 border rounded-lg">
                        <div className="flex-1">
                          <h4 className="font-medium text-sm md:text-base">{category.name}</h4>
                          <div className="text-xs md:text-sm text-gray-600 mt-1">
                            {category.questionsAnswered} questions answered
                          </div>
                        </div>
                        <div className="flex items-center gap-2 md:gap-4 mt-2 md:mt-0">
                          <div className="text-right">
                            <div className={`text-sm md:text-lg font-bold ${getAccuracyColor(category.accuracy)}`}>
                              {category.accuracy.toFixed(1)}%
                            </div>
                            <div className="text-xs text-gray-500">accuracy</div>
                          </div>
                          <div className="w-16 md:w-20">
                            <Progress value={category.accuracy} className="h-2" />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Assignment Performance Tab */}
          <TabsContent value="assignments" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Award className="w-5 h-5" />
                  Assignment Performance
                </CardTitle>
              </CardHeader>
              <CardContent>
                {analytics.assignmentPerformance.length === 0 ? (
                  <p className="text-center text-gray-500 py-8">No assignments in selected time range</p>
                ) : (
                  <div className="space-y-3">
                    {analytics.assignmentPerformance.map((assignment) => (
                      <div key={assignment.id} className="p-3 md:p-4 border rounded-lg">
                        <div className="flex flex-col md:flex-row md:items-center justify-between mb-3">
                          <div className="flex-1">
                            <h4 className="font-medium text-sm md:text-base">{assignment.title}</h4>
                            <div className="flex flex-wrap gap-2 md:gap-4 text-xs md:text-sm text-gray-600 mt-1">
                              <span>{assignment.submissionCount} submissions</span>
                              {assignment.dueDate && (
                                <span>Due: {new Date(assignment.dueDate).toLocaleDateString()}</span>
                              )}
                              <Badge variant={assignment.status === 'PUBLISHED' ? 'default' : 'secondary'}>
                                {assignment.status}
                              </Badge>
                            </div>
                          </div>
                          <div className="text-right mt-2 md:mt-0">
                            <div className={`text-sm md:text-lg font-bold ${getAccuracyColor(assignment.averageScore)}`}>
                              {assignment.averageScore.toFixed(1)}%
                            </div>
                            <div className="text-xs text-gray-500">avg score</div>
                          </div>
                        </div>
                        {assignment.submissions.length > 0 && (
                          <div className="space-y-2">
                            <h5 className="text-xs md:text-sm font-medium text-gray-700">Recent Submissions:</h5>
                            {assignment.submissions.slice(0, 3).map((submission) => (
                              <div key={`${submission.userId}-${submission.submittedAt}`} className="flex justify-between items-center text-xs md:text-sm">
                                <span>{submission.userName}</span>
                                <div className="flex items-center gap-2">
                                  <span className={getAccuracyColor(submission.score)}>
                                    {submission.score.toFixed(1)}%
                                  </span>
                                  <span className="text-gray-500">
                                    {formatTime(submission.timeSpent)}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Recent Activity Tab */}
          <TabsContent value="activity" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="w-5 h-5" />
                  Recent Activity
                </CardTitle>
              </CardHeader>
              <CardContent>
                {analytics.recentActivity.length === 0 ? (
                  <p className="text-center text-gray-500 py-8">No recent activity</p>
                ) : (
                  <div className="space-y-3">
                    {analytics.recentActivity.map((activity) => (
                      <div key={activity.id} className="flex flex-col md:flex-row md:items-center justify-between p-3 border rounded-lg">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-medium text-sm md:text-base">{activity.userName}</span>
                            <Badge variant="outline" className="text-xs">{activity.categoryName}</Badge>
                          </div>
                          <div className="flex flex-wrap gap-2 md:gap-4 text-xs md:text-sm text-gray-600">
                            <span>{activity.questionsCount} questions</span>
                            <span>{activity.correctAnswers} correct</span>
                            <span>{formatTime(activity.timeSpent)}</span>
                            <span>{new Date(activity.startedAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                        <div className="text-right mt-2 md:mt-0">
                          <div className={`text-sm md:text-base font-bold ${getAccuracyColor(activity.accuracy)}`}>
                            {activity.accuracy.toFixed(1)}%
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Member Analytics Tab */}
          <TabsContent value="member-analytics" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <User className="w-5 h-5" />
                    Individual Member Analytics
                  </CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {/* Member Selection */}
                  <div className="space-y-2">
                    <Label htmlFor="member-select">Select Team Member</Label>
                    <Select value={selectedMemberId || ''} onValueChange={setSelectedMemberId}>
                      <SelectTrigger id="member-select" className="w-full md:w-[300px]">
                        <SelectValue placeholder="Choose a member to view analytics" />
                      </SelectTrigger>
                      <SelectContent>
                        {analytics.memberPerformance.map((member) => (
                          <SelectItem key={member.userId} value={member.userId}>
                            <div className="flex items-center justify-between w-full">
                              <span>{member.name}</span>
                              <span className="text-xs text-gray-500 ml-2">({member.questionsAnswered} questions)</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Member Analytics Dashboard */}
                  {selectedMemberId ? (
                    <div className="space-y-8">
                      {/* Overview Stats */}
                      <OverviewStats timeRange={timeRange} userId={selectedMemberId} />

                      {/* Practice Heatmap */}
                      <Card>
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2">
                            <Calendar className="w-5 h-5" />
                            Practice Activity
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <PracticeHeatmap timeRange={timeRange} userId={selectedMemberId} />
                        </CardContent>
                      </Card>

                      {/* Charts Row */}
                      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                        {/* Time Spent Chart */}
                        <Card className="xl:col-span-2">
                          <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                              <Clock className="w-5 h-5" />
                              Time Spent Analysis
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            <TimeSpentChart timeRange={timeRange} userId={selectedMemberId} />
                          </CardContent>
                        </Card>

                        {/* Recent Activity */}
                        <RecentActivity timeRange={timeRange} userId={selectedMemberId} />
                      </div>

                      {/* Category Performance */}
                      <Card>
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2">
                            <TrendingUp className="w-5 h-5" />
                            Category Performance
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <CategoryPerformanceChart timeRange={timeRange} userId={selectedMemberId} />
                        </CardContent>
                      </Card>

                      {/* Strengths & Weaknesses */}
                      <Card>
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2">
                            <Brain className="w-5 h-5" />
                            Performance Analysis
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <StrengthsWeaknesses timeRange={timeRange} userId={selectedMemberId} />
                        </CardContent>
                      </Card>
                    </div>
                  ) : (
                    <div className="text-center py-12">
                      <User className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-500">Select a team member to view their analytics</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}