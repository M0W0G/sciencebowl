'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PracticeHeatmap } from '@/components/analytics/practice-heatmap'
import { TimeSpentChart } from '@/components/analytics/time-spent-chart'
import { CategoryPerformanceChart } from '@/components/analytics/category-performance-chart'
import { StrengthsWeaknesses } from '@/components/analytics/strengths-weaknesses'
import { OverviewStats } from '@/components/analytics/overview-stats'
import { RecentActivity } from '@/components/analytics/recent-activity'
import { AuthGuard } from '@/components/auth-guard'
import { 
  BarChart3, 
  TrendingUp, 
  Clock, 
  Target, 
  Calendar,
  Users,
  Award,
  Brain
} from 'lucide-react'

export default function AnalyticsPage() {
  const [activeTab, setActiveTab] = useState('personal')
  const [timeRange, setTimeRange] = useState('30d') // 7d, 30d, 90d, 1y
  
  return (
    <AuthGuard feature="analytics">
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3">
              <BarChart3 className="w-8 h-8 text-blue-600" />
              <div>
                <h1 className="text-2xl md:text-3xl font-bold text-gray-900">Analytics Dashboard</h1>
                <p className="text-sm md:text-base text-gray-600">Track your progress and identify areas for improvement</p>
              </div>
            </div>
            
            {/* Time Range Selector */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <span className="text-sm text-gray-600 hidden sm:block">Time Range:</span>
              <div className="grid grid-cols-3 sm:flex rounded-lg border border-gray-200 bg-white p-1">
                {[
                  { value: 'today', label: 'Today' },
                  { value: '7d', label: '7 days' },
                  { value: '30d', label: '30 days' },
                  { value: '90d', label: '90 days' },
                  { value: '1y', label: '1 year' }
                ].map((option) => (
                  <button
                    key={option.value}
                    onClick={() => setTimeRange(option.value)}
                    className={`px-3 py-1 text-sm rounded-md transition-colors ${
                      timeRange === option.value
                        ? 'bg-blue-100 text-blue-700'
                        : 'text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2 lg:w-auto lg:grid-cols-2">
            <TabsTrigger value="personal" className="flex items-center gap-2">
              <Target className="w-4 h-4" />
              Personal Analytics
            </TabsTrigger>
            <TabsTrigger value="team" className="flex items-center gap-2">
              <Users className="w-4 h-4" />
              Team Analytics
            </TabsTrigger>
          </TabsList>

          {/* Personal Analytics Tab */}
          <TabsContent value="personal" className="space-y-8">
            {/* Overview Stats */}
            <OverviewStats timeRange={timeRange} />

            {/* Practice Heatmap */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="w-5 h-5" />
                  Practice Activity
                </CardTitle>
              </CardHeader>
              <CardContent>
                <PracticeHeatmap timeRange={timeRange} />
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
                  <TimeSpentChart timeRange={timeRange} />
                </CardContent>
              </Card>

              {/* Recent Activity */}
              <RecentActivity timeRange={timeRange} />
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
                <CategoryPerformanceChart timeRange={timeRange} />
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
                <StrengthsWeaknesses timeRange={timeRange} />
              </CardContent>
            </Card>

          </TabsContent>

          {/* Team Analytics Tab */}
          <TabsContent value="team" className="space-y-8">
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Users className="w-16 h-16 text-blue-500 mb-4" />
                <h2 className="text-xl font-semibold text-gray-900 mb-2">
                  Team Analytics
                </h2>
                <p className="text-gray-600 mb-6 text-center max-w-md">
                  To view team analytics and compare performance with teammates, please visit your team&apos;s page.
                </p>
                <Button 
                  onClick={() => window.location.href = '/teams'}
                  className="flex items-center gap-2"
                >
                  <Users className="w-4 h-4" />
                  Go to Teams
                </Button>
                <p className="text-sm text-gray-500 mt-4">
                  Select a team and click on the Analytics button to view detailed team insights.
                </p>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
    </AuthGuard>
  )
}