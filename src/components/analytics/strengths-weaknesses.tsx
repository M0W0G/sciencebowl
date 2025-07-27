'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { getStrengthsAndWeaknesses } from '@/lib/analytics-data'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { 
  TrendingUp, 
  TrendingDown, 
  Award, 
  AlertTriangle, 
  Play,
  Target,
  Brain,
  Zap
} from 'lucide-react'

interface PerformanceData {
  category: string
  accuracy: number
  questionsAnswered: number
  improvement: number
}

interface StrengthsWeaknessesProps {
  timeRange: string
  userId?: string
}

export function StrengthsWeaknesses({ timeRange, userId }: StrengthsWeaknessesProps) {
  const [data, setData] = useState<{
    strengths: PerformanceData[]
    weaknesses: PerformanceData[]
    totalCategories?: number
  }>({ strengths: [], weaknesses: [] })
  const router = useRouter()

  useEffect(() => {
    const loadData = async () => {
      try {
        const performanceData = await getStrengthsAndWeaknesses(timeRange, userId)
        setData(performanceData || { strengths: [], weaknesses: [], totalCategories: 0 })
      } catch (error) {
        console.error('Error loading strengths/weaknesses data:', error)
        setData({ strengths: [], weaknesses: [], totalCategories: 0 })
      }
    }
    
    loadData()
  }, [timeRange, userId])

  const handlePracticeWeakness = (category: string) => {
    // Navigate to practice configuration with pre-filled category
    const searchParams = new URLSearchParams({
      category: category,
      mode: 'adaptive',
      focus: 'weakness'
    })
    router.push(`/practice/configure?${searchParams.toString()}`)
  }

  const getStrengthLevel = (accuracy: number) => {
    if (accuracy >= 95) return { label: 'Exceptional', color: 'bg-purple-500', icon: '🏆' }
    if (accuracy >= 90) return { label: 'Excellent', color: 'bg-green-500', icon: '🌟' }
    if (accuracy >= 85) return { label: 'Very Good', color: 'bg-green-400', icon: '✨' }
    if (accuracy >= 80) return { label: 'Good', color: 'bg-blue-400', icon: '👍' }
    return { label: 'Developing', color: 'bg-gray-400', icon: '📚' }
  }

  const getWeaknessUrgency = (accuracy: number) => {
    if (accuracy < 50) return { label: 'Critical', color: 'bg-red-500', priority: 'HIGH' }
    if (accuracy < 65) return { label: 'Needs Work', color: 'bg-orange-500', priority: 'MEDIUM' }
    if (accuracy < 75) return { label: 'Room for Growth', color: 'bg-yellow-500', priority: 'LOW' }
    return { label: 'Minor Gap', color: 'bg-blue-400', priority: 'LOW' }
  }

  const getTrendIcon = (improvement: number) => {
    if (improvement > 2) return <TrendingUp className="w-4 h-4 text-green-600" />
    if (improvement < -2) return <TrendingDown className="w-4 h-4 text-red-600" />
    return <div className="w-4 h-4" />
  }

  return (
    <div className="space-y-6">
      {/* Performance Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="text-center p-4 bg-green-50 rounded-lg">
          <Award className="w-8 h-8 text-green-600 mx-auto mb-2" />
          <div className="text-2xl font-bold text-green-700">{data.strengths.length}</div>
          <div className="text-sm text-green-600">Strong areas</div>
        </div>
        <div className="text-center p-4 bg-orange-50 rounded-lg">
          <Target className="w-8 h-8 text-orange-600 mx-auto mb-2" />
          <div className="text-2xl font-bold text-orange-700">{data.weaknesses.length}</div>
          <div className="text-sm text-orange-600">Areas to improve</div>
        </div>
        <div className="text-center p-4 bg-blue-50 rounded-lg">
          <Brain className="w-8 h-8 text-blue-600 mx-auto mb-2" />
          <div className="text-2xl font-bold text-blue-700">
            {data.totalCategories || (data.strengths.length + data.weaknesses.length)}
          </div>
          <div className="text-sm text-blue-600">Total categories</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Strengths */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="w-5 h-5 text-green-600" />
              Top Strengths
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {data.strengths.map((strength, index) => {
                const strengthLevel = getStrengthLevel(strength.accuracy)
                
                return (
                  <div key={strength.category} className="flex items-center space-x-4 p-3 bg-green-50 rounded-lg">
                    <div className="flex items-center space-x-2">
                      <div className="text-xl">{strengthLevel.icon}</div>
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-gray-700">#{index + 1}</span>
                        <Badge className={`${strengthLevel.color} text-white text-xs`}>
                          {strengthLevel.label}
                        </Badge>
                      </div>
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <h4 className="font-medium text-gray-900 truncate">
                          {strength.category}
                        </h4>
                        <div className="flex items-center space-x-1">
                          {getTrendIcon(strength.improvement)}
                          <span className="text-sm font-semibold text-green-700">
                            {strength.accuracy.toFixed(1)}%
                          </span>
                        </div>
                      </div>
                      
                      <Progress value={strength.accuracy} className="h-2 mb-1" />
                      
                      <div className="flex items-center justify-between text-xs text-gray-600">
                        <span>{strength.questionsAnswered} questions</span>
                        <span className="flex items-center space-x-1">
                          {strength.improvement > 0 ? '+' : ''}
                          {strength.improvement.toFixed(1)}% trend
                        </span>
                      </div>
                    </div>
                  </div>
                )
              })}
              
              {data.strengths.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  <Award className="w-12 h-12 text-gray-300 mx-auto mb-2" />
                  <p className="text-sm">No strong areas yet</p>
                  <p className="text-xs text-gray-400">Achieve 80%+ accuracy in a category to see it as a strength</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Weaknesses */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-orange-600" />
              Areas for Improvement
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {data.weaknesses.map((weakness, index) => {
                const weaknessUrgency = getWeaknessUrgency(weakness.accuracy)
                
                return (
                  <div key={weakness.category} className="flex items-center space-x-4 p-3 bg-orange-50 rounded-lg">
                    <div className="flex items-center space-x-2">
                      <div className="text-xl">📚</div>
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-gray-700">#{index + 1}</span>
                        <Badge className={`${weaknessUrgency.color} text-white text-xs`}>
                          {weaknessUrgency.label}
                        </Badge>
                      </div>
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <h4 className="font-medium text-gray-900 truncate">
                          {weakness.category}
                        </h4>
                        <div className="flex items-center space-x-1">
                          {getTrendIcon(weakness.improvement)}
                          <span className="text-sm font-semibold text-orange-700">
                            {weakness.accuracy.toFixed(1)}%
                          </span>
                        </div>
                      </div>
                      
                      <Progress value={weakness.accuracy} className="h-2 mb-2" />
                      
                      <div className="flex items-center justify-between">
                        <div className="text-xs text-gray-600">
                          {weakness.questionsAnswered} questions
                        </div>
                        <Button
                          size="sm"
                          onClick={() => handlePracticeWeakness(weakness.category)}
                          className="h-6 px-2 text-xs"
                        >
                          <Play className="w-3 h-3 mr-1" />
                          Practice
                        </Button>
                      </div>
                    </div>
                  </div>
                )
              })}
              
              {data.weaknesses.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  <Zap className="w-12 h-12 text-gray-300 mx-auto mb-2" />
                  <p className="text-sm">No areas needing improvement</p>
                  <p className="text-xs text-gray-400">All your categories are 75%+ accuracy - excellent work!</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Action Recommendations */}
      {data.weaknesses.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="w-5 h-5 text-blue-600" />
              Recommended Actions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-blue-50 rounded-lg">
                  <h4 className="font-medium text-blue-900 mb-2">Focus Practice</h4>
                  <p className="text-sm text-blue-800 mb-3">
                    Spend extra time on your weakest category: <strong>{data.weaknesses[0]?.category}</strong>
                  </p>
                  <Button
                    size="sm"
                    onClick={() => handlePracticeWeakness(data.weaknesses[0]?.category)}
                    className="w-full"
                  >
                    <Play className="w-4 h-4 mr-2" />
                    Start Focused Practice
                  </Button>
                </div>
                
                <div className="p-4 bg-purple-50 rounded-lg">
                  <h4 className="font-medium text-purple-900 mb-2">Balanced Review</h4>
                  <p className="text-sm text-purple-800 mb-3">
                    Practice all weak areas to improve overall performance
                  </p>
                  <Button
                    size="sm"
                    onClick={() => router.push('/practice/configure?mode=adaptive')}
                    className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white"
                  >
                    <Target className="w-4 h-4 mr-2" />
                    Adaptive Practice
                  </Button>
                </div>
              </div>
              
              <div className="bg-gray-50 p-4 rounded-lg">
                <h4 className="font-medium text-gray-900 mb-2">Performance Tips</h4>
                <div className="space-y-2 text-sm text-gray-700">
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-blue-500 rounded-full" />
                    <span>Focus on consistency rather than speed when accuracy is below 75%</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-green-500 rounded-full" />
                    <span>Review explanations carefully after each incorrect answer</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-purple-500 rounded-full" />
                    <span>Practice weak areas for 15-20 minutes daily for best results</span>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}