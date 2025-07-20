'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { TopicNavigation } from '@/components/topic-navigation'
import { type Topic } from '@/types/categories'
import { BookOpen, Play, BarChart } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface Stats {
  totalQuestions: number;
  totalCategories: number;
  questionTypes: Record<string, number>;
  difficulties: Record<string, number>;
}

interface CategoryStats {
  questionsAnswered: number;
  correctAnswers: number;
  accuracy: number;
  timeSpent: number;
  completedSessions: number;
  lastPracticed: string | null;
}

export default function PracticePage() {
  const router = useRouter()
  const [selectedTopic, setSelectedTopic] = useState<Topic | null>(null)
  const [stats, setStats] = useState<Stats | null>(null)
  const [categoryStats, setCategoryStats] = useState<CategoryStats | null>(null)
  const [categoryStatsLoading, setCategoryStatsLoading] = useState(false)

  useEffect(() => {
    fetchStats()
  }, [])

  const fetchStats = async () => {
    try {
      const response = await fetch('/api/stats')
      if (response.ok) {
        const data = await response.json()
        setStats(data)
      }
    } catch (error) {
      console.error('Failed to fetch stats:', error)
    }
  }

  const fetchCategoryStats = async (categoryId: string) => {
    try {
      setCategoryStatsLoading(true)
      const response = await fetch(`/api/user/category-stats?categoryId=${categoryId}`)
      if (response.ok) {
        const data = await response.json()
        setCategoryStats(data.stats)
      } else {
        setCategoryStats(null)
      }
    } catch (error) {
      console.error('Failed to fetch category stats:', error)
      setCategoryStats(null)
    } finally {
      setCategoryStatsLoading(false)
    }
  }

  const handleTopicSelect = (topic: Topic) => {
    setSelectedTopic(topic)
    setCategoryStats(null)
    if (topic.id) {
      fetchCategoryStats(topic.id)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            Practice Questions
          </h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Choose a topic to start practicing Science Bowl questions. 
            Our AI-powered feedback system will help you learn from every answer.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Topic Navigation */}
          <div className="lg:col-span-1">
            <TopicNavigation 
              onTopicSelect={handleTopicSelect}
              className="sticky top-24"
            />
          </div>

          {/* Selected Topic / Practice Area */}
          <div className="lg:col-span-2">
            {selectedTopic ? (
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                {/* Selected Topic Header */}
                <div className="mb-6">
                  <div className="flex items-center space-x-2 mb-2">
                    <BookOpen className="w-5 h-5 text-blue-600" />
                    <span className="text-sm font-medium text-blue-600">Selected Topic</span>
                  </div>
                  <h2 className="text-2xl font-bold text-gray-900 mb-2">
                    {selectedTopic.name}
                  </h2>
                  {selectedTopic.description && (
                    <p className="text-gray-600">
                      {selectedTopic.description}
                    </p>
                  )}
                </div>

                {/* Topic Stats */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                  <div className="bg-blue-50 rounded-lg p-4 text-center">
                    <div className="text-2xl font-bold text-blue-600">
                      {selectedTopic.questionCount || 0}
                    </div>
                    <div className="text-sm text-gray-600">Available Questions</div>
                  </div>
                  <div className="bg-green-50 rounded-lg p-4 text-center">
                    <div className="text-2xl font-bold text-green-600">
                      {categoryStatsLoading ? '...' : 
                       categoryStats ? `${categoryStats.accuracy.toFixed(1)}%` : '--'}
                    </div>
                    <div className="text-sm text-gray-600">Your Accuracy</div>
                  </div>
                  <div className="bg-purple-50 rounded-lg p-4 text-center">
                    <div className="text-2xl font-bold text-purple-600">
                      {categoryStatsLoading ? '...' : 
                       categoryStats ? categoryStats.questionsAnswered : '--'}
                    </div>
                    <div className="text-sm text-gray-600">Questions Answered</div>
                  </div>
                </div>

                {/* Subtopics */}
                {selectedTopic.children && selectedTopic.children.length > 0 && (
                  <div className="mb-6">
                    <h3 className="text-lg font-semibold text-gray-900 mb-3">Subtopics</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {selectedTopic.children.map((subtopic) => (
                        <button
                          key={subtopic.id}
                          onClick={() => setSelectedTopic(subtopic)}
                          className="text-left p-3 border border-gray-200 rounded-lg hover:border-blue-300 hover:bg-blue-50 transition-colors duration-200"
                        >
                          <div className="font-medium text-gray-900">{subtopic.name}</div>
                          {subtopic.description && (
                            <div className="text-sm text-gray-600 mt-1">{subtopic.description}</div>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Practice Options */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-900">Practice Modes</h3>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="border border-gray-200 rounded-lg p-4 hover:border-blue-300 hover:bg-blue-50 transition-colors duration-200">
                      <div className="flex items-center space-x-3 mb-3">
                        <Play className="w-5 h-5 text-blue-600" />
                        <h4 className="font-semibold text-gray-900">Quick Practice</h4>
                      </div>
                      <p className="text-sm text-gray-600 mb-4">
                        Jump right into practicing with random questions from this topic.
                      </p>
                      <Button 
                        className="w-full"
                        onClick={() => router.push(`/practice/configure?categoryId=${selectedTopic.id}`)}
                      >
                        Start Practice
                      </Button>
                    </div>

                    <div className="border border-gray-200 rounded-lg p-4 hover:border-blue-300 hover:bg-blue-50 transition-colors duration-200">
                      <div className="flex items-center space-x-3 mb-3">
                        <BarChart className="w-5 h-5 text-green-600" />
                        <h4 className="font-semibold text-gray-900">Adaptive Practice</h4>
                      </div>
                      <p className="text-sm text-gray-600 mb-4">
                        AI-powered practice that adapts to your skill level and focuses on weak areas.
                      </p>
                      <Button 
                        variant="outline" 
                        className="w-full"
                        onClick={() => router.push(`/practice/adaptive`)}
                      >
                        Start Adaptive
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* Default State */
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center">
                <BookOpen className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <h2 className="text-xl font-semibold text-gray-900 mb-2">
                  Select a Topic to Get Started
                </h2>
                <p className="text-gray-600 mb-6">
                  Browse through our comprehensive topic hierarchy on the left to find questions 
                  that match your study needs. From basic concepts to advanced topics, 
                  we have questions across all Science Bowl categories.
                </p>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-md mx-auto mb-6">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-blue-600">
                      {stats?.totalQuestions || 0}
                    </div>
                    <div className="text-sm text-gray-600">Total Questions</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-600">
                      {stats?.totalCategories || 0}
                    </div>
                    <div className="text-sm text-gray-600">Major Categories</div>
                  </div>
                </div>

                <div className="border-t border-gray-200 pt-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    Or try AI-Powered Adaptive Practice
                  </h3>
                  <p className="text-gray-600 mb-4">
                    Let our advanced IRT algorithms automatically select the best questions for your skill level across all categories.
                  </p>
                  <Button 
                    onClick={() => router.push('/practice/adaptive')}
                    className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
                  >
                    Start Adaptive Practice
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}