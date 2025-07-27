'use client'

import { useState, useEffect } from 'react'
import { getAnalyticsData } from '@/lib/analytics-data'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { TrendingUp, TrendingDown, Minus, ChevronRight } from 'lucide-react'

interface CategoryPerformance {
  category: string
  accuracy: number
  questionsAnswered: number
  timeSpent: number
  avgTimePerQuestion: number
  improvement: number
}

interface CategoryPerformanceChartProps {
  timeRange: string
  userId?: string
}

export function CategoryPerformanceChart({ timeRange, userId }: CategoryPerformanceChartProps) {
  const [data, setData] = useState<CategoryPerformance[]>([])
  const [sortBy, setSortBy] = useState<'accuracy' | 'questions' | 'improvement'>('accuracy')
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null)

  useEffect(() => {
    const loadData = async () => {
      try {
        const analyticsData = await getAnalyticsData(timeRange, userId)
        setData(Array.isArray(analyticsData.categoryPerformance) ? analyticsData.categoryPerformance : [])
      } catch (error) {
        console.error('Error loading category performance data:', error)
        setData([])
      }
    }
    
    loadData()
  }, [timeRange, userId])

  const sortedData = [...data].sort((a, b) => {
    switch (sortBy) {
      case 'accuracy':
        return b.accuracy - a.accuracy
      case 'questions':
        return b.questionsAnswered - a.questionsAnswered
      case 'improvement':
        return b.improvement - a.improvement
      default:
        return b.accuracy - a.accuracy
    }
  })

  const getAccuracyColor = (accuracy: number) => {
    if (accuracy >= 90) return 'bg-green-500'
    if (accuracy >= 80) return 'bg-green-400'
    if (accuracy >= 70) return 'bg-yellow-400'
    if (accuracy >= 60) return 'bg-orange-400'
    return 'bg-red-400'
  }

  const getImprovementIcon = (improvement: number) => {
    if (improvement > 2) return <TrendingUp className="w-4 h-4 text-green-600" />
    if (improvement < -2) return <TrendingDown className="w-4 h-4 text-red-600" />
    return <Minus className="w-4 h-4 text-gray-400" />
  }

  const getImprovementColor = (improvement: number) => {
    if (improvement > 2) return 'text-green-600 bg-green-50'
    if (improvement < -2) return 'text-red-600 bg-red-50'
    return 'text-gray-600 bg-gray-50'
  }

  const formatTime = (minutes: number) => {
    if (minutes < 1) return '<1m'
    if (minutes < 60) return `${Math.round(minutes)}m`
    const hours = Math.floor(minutes / 60)
    const remainingMinutes = Math.round(minutes % 60)
    return `${hours}h ${remainingMinutes}m`
  }

  const totalQuestions = data.reduce((sum, cat) => sum + cat.questionsAnswered, 0)
  const overallAccuracy = data.length > 0 ? 
    data.reduce((sum, cat) => sum + cat.accuracy, 0) / data.length : 0

  return (
    <div className="space-y-6">
      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="text-center p-4 bg-blue-50 rounded-lg">
          <div className="text-2xl font-bold text-blue-700">{data.length}</div>
          <div className="text-sm text-blue-600">Categories practiced</div>
        </div>
        <div className="text-center p-4 bg-green-50 rounded-lg">
          <div className="text-2xl font-bold text-green-700">{overallAccuracy.toFixed(1)}%</div>
          <div className="text-sm text-green-600">Overall accuracy</div>
        </div>
        <div className="text-center p-4 bg-purple-50 rounded-lg">
          <div className="text-2xl font-bold text-purple-700">{totalQuestions}</div>
          <div className="text-sm text-purple-600">Total questions</div>
        </div>
      </div>

      {/* Sort Controls */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Category Performance</h3>
        <div className="flex rounded-lg border border-gray-200 bg-white p-1">
          <button
            onClick={() => setSortBy('accuracy')}
            className={`px-3 py-1 text-sm rounded-md transition-colors ${
              sortBy === 'accuracy'
                ? 'bg-blue-100 text-blue-700'
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            Accuracy
          </button>
          <button
            onClick={() => setSortBy('questions')}
            className={`px-3 py-1 text-sm rounded-md transition-colors ${
              sortBy === 'questions'
                ? 'bg-blue-100 text-blue-700'
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            Volume
          </button>
          <button
            onClick={() => setSortBy('improvement')}
            className={`px-3 py-1 text-sm rounded-md transition-colors ${
              sortBy === 'improvement'
                ? 'bg-blue-100 text-blue-700'
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            Improvement
          </button>
        </div>
      </div>

      {/* Category Performance Bars */}
      <div className="space-y-3">
        {sortedData.map((category, index) => (
          <div key={category.category} className="border border-gray-200 rounded-lg p-4 bg-white">
            <div 
              className="flex items-center justify-between cursor-pointer"
              onClick={() => setExpandedCategory(
                expandedCategory === category.category ? null : category.category
              )}
            >
              <div className="flex items-center space-x-4 flex-1">
                <div className="flex items-center space-x-2">
                  <div className={`w-3 h-3 rounded-full ${getAccuracyColor(category.accuracy)}`} />
                  <span className="text-sm font-medium text-gray-700">
                    #{index + 1}
                  </span>
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-medium text-gray-900 truncate">
                      {category.category}
                    </h4>
                    <div className="flex items-center space-x-2">
                      {getImprovementIcon(category.improvement)}
                      <span className={`text-xs px-2 py-1 rounded ${getImprovementColor(category.improvement)}`}>
                        {category.improvement > 0 ? '+' : ''}{category.improvement.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                  
                  <div className="mb-2">
                    <Progress value={category.accuracy} className="h-2" />
                  </div>
                  
                  <div className="flex items-center justify-between text-sm text-gray-600">
                    <span>{category.accuracy.toFixed(1)}% accuracy</span>
                    <span>{category.questionsAnswered} questions</span>
                  </div>
                </div>
              </div>
              
              <ChevronRight className={`w-4 h-4 text-gray-400 transition-transform ${
                expandedCategory === category.category ? 'rotate-90' : ''
              }`} />
            </div>

            {/* Expanded Details */}
            {expandedCategory === category.category && (
              <div className="mt-4 pt-4 border-t border-gray-100">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="text-center p-3 bg-gray-50 rounded-lg">
                    <div className="text-lg font-semibold text-gray-900">
                      {formatTime(category.timeSpent)}
                    </div>
                    <div className="text-xs text-gray-600">Total time spent</div>
                  </div>
                  <div className="text-center p-3 bg-gray-50 rounded-lg">
                    <div className="text-lg font-semibold text-gray-900">
                      {formatTime(category.avgTimePerQuestion)}
                    </div>
                    <div className="text-xs text-gray-600">Avg time per question</div>
                  </div>
                  <div className="text-center p-3 bg-gray-50 rounded-lg">
                    <div className="text-lg font-semibold text-gray-900">
                      {((category.questionsAnswered / totalQuestions) * 100).toFixed(1)}%
                    </div>
                    <div className="text-xs text-gray-600">Of total practice</div>
                  </div>
                </div>
                
                <div className="mt-4 flex justify-center">
                  <button className="text-sm text-blue-600 hover:text-blue-800 transition-colors">
                    Practice more in {category.category} →
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Performance Insights */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="font-medium text-blue-900 mb-2">Performance Insights</h4>
        <div className="space-y-2 text-sm text-blue-800">
          {sortedData.length > 0 && (
            <>
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-blue-500 rounded-full" />
                <span>
                  Your strongest subject is <strong>{sortedData[0].category}</strong> with {sortedData[0].accuracy.toFixed(1)}% accuracy
                </span>
              </div>
              {sortedData.length > 1 && (
                <div className="flex items-center space-x-2">
                  <div className="w-2 h-2 bg-orange-500 rounded-full" />
                  <span>
                    Focus on <strong>{sortedData[sortedData.length - 1].category}</strong> to improve your overall performance
                  </span>
                </div>
              )}
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-green-500 rounded-full" />
                <span>
                  You&apos;ve answered {totalQuestions} questions across {data.length} different categories
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}