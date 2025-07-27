'use client'

import { useState, useEffect } from 'react'
import { getTimeSpentData } from '@/lib/analytics-data'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Clock, TrendingUp, Target } from 'lucide-react'

interface TimeSpentData {
  date: string
  timeSpent: number
  questionsAnswered: number
  efficiency: number
}

interface TimeSpentChartProps {
  timeRange: string
  userId?: string
}

export function TimeSpentChart({ timeRange, userId }: TimeSpentChartProps) {
  const [data, setData] = useState<TimeSpentData[]>([])
  const [chartType, setChartType] = useState<'time' | 'efficiency'>('time')

  useEffect(() => {
    const loadData = async () => {
      try {
        const timeData = await getTimeSpentData(timeRange, userId)
        setData(Array.isArray(timeData) ? timeData : [])
      } catch (error) {
        console.error('Error loading time spent data:', error)
        setData([])
      }
    }
    
    loadData()
  }, [timeRange, userId])

  const totalTime = data.reduce((sum, d) => sum + d.timeSpent, 0)
  const avgTime = data.length > 0 ? totalTime / data.length : 0
  const avgEfficiency = data.length > 0 ? 
    data.reduce((sum, d) => sum + d.efficiency, 0) / data.length : 0

  const maxTime = Math.max(...data.map(d => d.timeSpent), 1)
  const maxEfficiency = Math.max(...data.map(d => d.efficiency), 1)

  const formatTime = (minutes: number) => {
    if (minutes < 60) return `${Math.round(minutes)}m`
    const hours = Math.floor(minutes / 60)
    const remainingMinutes = Math.round(minutes % 60)
    return `${hours}h ${remainingMinutes}m`
  }

  const getTimeColor = (time: number) => {
    const intensity = time / maxTime
    if (intensity > 0.8) return 'bg-blue-500'
    if (intensity > 0.6) return 'bg-blue-400'
    if (intensity > 0.4) return 'bg-blue-300'
    if (intensity > 0.2) return 'bg-blue-200'
    return 'bg-blue-100'
  }

  const getEfficiencyColor = (efficiency: number) => {
    const intensity = efficiency / maxEfficiency
    if (intensity > 0.8) return 'bg-green-500'
    if (intensity > 0.6) return 'bg-green-400'
    if (intensity > 0.4) return 'bg-green-300'
    if (intensity > 0.2) return 'bg-green-200'
    return 'bg-green-100'
  }

  // Group data by week for better visualization
  const weeklyData = data.reduce((acc, item) => {
    const weekStart = new Date(item.date)
    weekStart.setDate(weekStart.getDate() - weekStart.getDay())
    const weekKey = weekStart.toISOString().split('T')[0]
    
    if (!acc[weekKey]) {
      acc[weekKey] = {
        weekStart: weekKey,
        totalTime: 0,
        totalQuestions: 0,
        sessions: 0
      }
    }
    
    acc[weekKey].totalTime += item.timeSpent
    acc[weekKey].totalQuestions += item.questionsAnswered
    acc[weekKey].sessions += 1
    
    return acc
  }, {} as Record<string, { weekStart: string; totalTime: number; totalQuestions: number; sessions: number }>)

  const weeklyArray = Object.values(weeklyData)
    .sort((a, b) => new Date(a.weekStart).getTime() - new Date(b.weekStart).getTime())

  return (
    <div className="space-y-6">
      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="text-center p-4 bg-blue-50 rounded-lg">
          <Clock className="w-8 h-8 text-blue-600 mx-auto mb-2" />
          <div className="text-2xl font-bold text-blue-700">{formatTime(totalTime)}</div>
          <div className="text-sm text-blue-600">Total time</div>
        </div>
        <div className="text-center p-4 bg-green-50 rounded-lg">
          <TrendingUp className="w-8 h-8 text-green-600 mx-auto mb-2" />
          <div className="text-2xl font-bold text-green-700">{formatTime(avgTime)}</div>
          <div className="text-sm text-green-600">Average per session</div>
        </div>
        <div className="text-center p-4 bg-purple-50 rounded-lg">
          <Target className="w-8 h-8 text-purple-600 mx-auto mb-2" />
          <div className="text-2xl font-bold text-purple-700">{avgEfficiency.toFixed(1)}</div>
          <div className="text-sm text-purple-600">Questions per minute</div>
        </div>
      </div>

      {/* Chart Type Toggle */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">
          {chartType === 'time' ? 'Time Spent Trends' : 'Efficiency Trends'}
        </h3>
        <div className="flex rounded-lg border border-gray-200 bg-white p-1">
          <button
            onClick={() => setChartType('time')}
            className={`px-3 py-1 text-sm rounded-md transition-colors ${
              chartType === 'time'
                ? 'bg-blue-100 text-blue-700'
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            Time Spent
          </button>
          <button
            onClick={() => setChartType('efficiency')}
            className={`px-3 py-1 text-sm rounded-md transition-colors ${
              chartType === 'efficiency'
                ? 'bg-green-100 text-green-700'
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            Efficiency
          </button>
        </div>
      </div>

      {/* Weekly Chart */}
      <div className="space-y-4">
        <div className="text-sm text-gray-600">Weekly breakdown</div>
        <div className="space-y-2">
          {weeklyArray.map((week, index) => {
            const weekEfficiency = week.totalQuestions / week.totalTime
            const value = chartType === 'time' ? week.totalTime : weekEfficiency
            const maxValue = chartType === 'time' ? 
              Math.max(...weeklyArray.map(w => w.totalTime)) : 
              Math.max(...weeklyArray.map(w => w.totalQuestions / w.totalTime))
            const percentage = (value / maxValue) * 100

            return (
              <div key={week.weekStart} className="flex items-center space-x-4">
                <div className="w-20 text-xs text-gray-500">
                  {new Date(week.weekStart).toLocaleDateString('en-US', { 
                    month: 'short', 
                    day: 'numeric' 
                  })}
                </div>
                <div className="flex-1 relative">
                  <div className="h-8 bg-gray-100 rounded-md overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        chartType === 'time' ? 'bg-blue-400' : 'bg-green-400'
                      }`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                  <div className="absolute inset-0 flex items-center px-3 text-xs font-medium text-gray-700">
                    {chartType === 'time' ? 
                      `${formatTime(week.totalTime)} (${week.sessions} sessions)` :
                      `${weekEfficiency.toFixed(1)} q/min (${week.totalQuestions} questions)`
                    }
                  </div>
                </div>
                <div className="w-16 text-right">
                  <Badge variant="outline" className="text-xs">
                    {chartType === 'time' ? formatTime(value) : `${value.toFixed(1)} q/m`}
                  </Badge>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Recent Daily Activity */}
      <div className="space-y-4">
        <div className="text-sm text-gray-600">Recent daily activity</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {data.slice(0, 12).map((day, index) => (
            <div key={`${day.date}-${index}`} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <div>
                <div className="text-sm font-medium">
                  {new Date(day.date).toLocaleDateString('en-US', { 
                    month: 'short', 
                    day: 'numeric' 
                  })}
                </div>
                <div className="text-xs text-gray-500">
                  {day.questionsAnswered} questions
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm font-medium">{formatTime(day.timeSpent)}</div>
                <div className="text-xs text-gray-500">
                  {day.efficiency.toFixed(1)} q/min
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}