'use client'

import { useState, useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { 
  Settings, 
  BookOpen, 
  Clock, 
  Target, 
  Shuffle, 
  BarChart3,
  ChevronLeft,
  Play,
  Info
} from 'lucide-react'
import { type Topic } from '@/types/categories'

interface PracticeConfig {
  categoryId: string
  questionCount: number
  questionTypes: string[]
  difficulties: string[]
  practiceMode: 'flashcard' | 'timed' | 'adaptive'
  randomOrder: boolean
  showExplanations: boolean
  timeLimit?: number // in minutes
}

const QUESTION_TYPES = [
  { value: 'TOSSUP', label: 'Toss-up Questions', description: 'Single answer questions' },
  { value: 'BONUS', label: 'Bonus Questions', description: 'Multi-part questions' },
  { value: 'MULTIPLE_CHOICE', label: 'Multiple Choice', description: 'A, B, C, D format' },
  { value: 'SHORT_ANSWER', label: 'Short Answer', description: 'Brief written responses' }
]

const DIFFICULTIES = [
  { value: 'EASY', label: 'Easy', color: 'bg-green-100 text-green-800' },
  { value: 'MEDIUM', label: 'Medium', color: 'bg-yellow-100 text-yellow-800' },
  { value: 'HARD', label: 'Hard', color: 'bg-orange-100 text-orange-800' },
  { value: 'VERY_HARD', label: 'Very Hard', color: 'bg-red-100 text-red-800' }
]

const PRACTICE_MODES = [
  {
    value: 'flashcard',
    label: 'Flashcard Mode',
    description: 'Study at your own pace with self-evaluation',
    icon: BookOpen,
    features: ['Self-paced', 'Show/hide answers', 'Progress tracking']
  },
  {
    value: 'timed',
    label: 'Timed Practice',
    description: 'Simulate competition conditions with time pressure',
    icon: Clock,
    features: ['Time limits', 'Competition simulation', 'Performance metrics']
  },
  {
    value: 'adaptive',
    label: 'Adaptive Learning',
    description: 'AI-powered difficulty adjustment based on performance',
    icon: BarChart3,
    features: ['Smart difficulty', 'Personalized feedback', 'Mastery tracking']
  }
]

function PracticeConfigContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  
  const [selectedCategory, setSelectedCategory] = useState<Topic | null>(null)
  const [loading, setLoading] = useState(true)
  const [config, setConfig] = useState<PracticeConfig>({
    categoryId: '',
    questionCount: 10,
    questionTypes: ['TOSSUP'],
    difficulties: ['EASY', 'MEDIUM', 'HARD', 'VERY_HARD'],
    practiceMode: 'flashcard',
    randomOrder: true,
    showExplanations: true,
    timeLimit: 30
  })

  useEffect(() => {
    const categoryId = searchParams.get('categoryId')
    if (categoryId) {
      setConfig(prev => ({ ...prev, categoryId }))
      fetchCategoryDetails(categoryId)
    } else {
      setLoading(false)
    }
  }, [searchParams])

  const fetchCategoryDetails = async (categoryId: string) => {
    try {
      const response = await fetch(`/api/categories/${categoryId}`)
      if (response.ok) {
        const category = await response.json()
        setSelectedCategory(category)
      }
    } catch (error) {
      console.error('Failed to fetch category details:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleQuestionTypeChange = (type: string, checked: boolean) => {
    setConfig(prev => ({
      ...prev,
      questionTypes: checked 
        ? [...prev.questionTypes, type]
        : prev.questionTypes.filter(t => t !== type)
    }))
  }

  const handleDifficultyChange = (difficulty: string, checked: boolean) => {
    setConfig(prev => ({
      ...prev,
      difficulties: checked 
        ? [...prev.difficulties, difficulty]
        : prev.difficulties.filter(d => d !== difficulty)
    }))
  }

  const handleStartPractice = () => {
    // Validate configuration
    if (config.questionTypes.length === 0) {
      alert('Please select at least one question type')
      return
    }
    
    if (config.difficulties.length === 0) {
      alert('Please select at least one difficulty level')
      return
    }

    // Create URL with configuration
    const params = new URLSearchParams({
      categoryId: config.categoryId,
      questionCount: config.questionCount.toString(),
      questionTypes: config.questionTypes.join(','),
      difficulties: config.difficulties.join(','),
      practiceMode: config.practiceMode,
      randomOrder: config.randomOrder.toString(),
      showExplanations: config.showExplanations.toString(),
      ...(config.timeLimit && { timeLimit: config.timeLimit.toString() })
    })
    
    router.push(`/practice/session?${params.toString()}`)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading practice configuration...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Button
            variant="outline"
            onClick={() => router.back()}
            className="flex items-center gap-2"
          >
            <ChevronLeft className="w-4 h-4" />
            Back
          </Button>
          
          <div className="flex items-center gap-3">
            <Settings className="w-8 h-8 text-blue-600" />
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Configure Practice</h1>
              <p className="text-gray-600">
                {selectedCategory ? `Setting up practice for ${selectedCategory.name}` : 'Customize your practice session'}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Configuration Form */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Selected Category */}
            {selectedCategory && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Target className="w-5 h-5" />
                    Selected Topic
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-lg">{selectedCategory.name}</h3>
                      {selectedCategory.description && (
                        <p className="text-gray-600 text-sm">{selectedCategory.description}</p>
                      )}
                    </div>
                    <Badge variant="secondary" className="text-sm">
                      {selectedCategory.questionCount || 0} questions
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Question Configuration */}
            <Card>
              <CardHeader>
                <CardTitle>Question Settings</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Question Count */}
                <div>
                  <Label htmlFor="questionCount">Number of Questions</Label>
                  <Input
                    id="questionCount"
                    type="number"
                    min="1"
                    max="100"
                    value={config.questionCount}
                    onChange={(e) => setConfig(prev => ({ 
                      ...prev, 
                      questionCount: parseInt(e.target.value) || 10 
                    }))}
                    className="mt-2"
                  />
                </div>

                {/* Question Types */}
                <div>
                  <Label className="text-base font-medium">Question Types</Label>
                  <div className="mt-3 space-y-3">
                    {QUESTION_TYPES.map(type => (
                      <div key={type.value} className="flex items-start space-x-3">
                        <Checkbox
                          id={type.value}
                          checked={config.questionTypes.includes(type.value)}
                          onCheckedChange={(checked) => 
                            handleQuestionTypeChange(type.value, checked as boolean)
                          }
                        />
                        <div className="flex-1">
                          <Label htmlFor={type.value} className="font-medium cursor-pointer">
                            {type.label}
                          </Label>
                          <p className="text-sm text-gray-600">{type.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Difficulty Levels */}
                <div>
                  <Label className="text-base font-medium">Difficulty Levels</Label>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    {DIFFICULTIES.map(difficulty => (
                      <div key={difficulty.value} className="flex items-center space-x-3">
                        <Checkbox
                          id={difficulty.value}
                          checked={config.difficulties.includes(difficulty.value)}
                          onCheckedChange={(checked) => 
                            handleDifficultyChange(difficulty.value, checked as boolean)
                          }
                        />
                        <Label htmlFor={difficulty.value} className="cursor-pointer">
                          <Badge className={difficulty.color}>{difficulty.label}</Badge>
                        </Label>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Practice Mode */}
            <Card>
              <CardHeader>
                <CardTitle>Practice Mode</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {PRACTICE_MODES.map(mode => {
                    const Icon = mode.icon
                    return (
                      <div
                        key={mode.value}
                        className={`p-4 border rounded-lg cursor-pointer transition-all ${
                          config.practiceMode === mode.value
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                        onClick={() => setConfig(prev => ({ ...prev, practiceMode: mode.value as any }))}
                      >
                        <div className="flex items-center gap-3 mb-2">
                          <Icon className="w-5 h-5 text-blue-600" />
                          <h4 className="font-semibold">{mode.label}</h4>
                        </div>
                        <p className="text-sm text-gray-600 mb-3">{mode.description}</p>
                        <div className="space-y-1">
                          {mode.features.map(feature => (
                            <div key={feature} className="flex items-center gap-2">
                              <div className="w-1.5 h-1.5 bg-blue-500 rounded-full"></div>
                              <span className="text-xs text-gray-600">{feature}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Additional Options */}
            <Card>
              <CardHeader>
                <CardTitle>Additional Options</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="randomOrder">Random Question Order</Label>
                    <p className="text-sm text-gray-600">Shuffle questions for varied practice</p>
                  </div>
                  <Checkbox
                    id="randomOrder"
                    checked={config.randomOrder}
                    onCheckedChange={(checked) => 
                      setConfig(prev => ({ ...prev, randomOrder: checked as boolean }))
                    }
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="showExplanations">Show Explanations</Label>
                    <p className="text-sm text-gray-600">Display detailed feedback after answers</p>
                  </div>
                  <Checkbox
                    id="showExplanations"
                    checked={config.showExplanations}
                    onCheckedChange={(checked) => 
                      setConfig(prev => ({ ...prev, showExplanations: checked as boolean }))
                    }
                  />
                </div>

                {config.practiceMode === 'timed' && (
                  <div>
                    <Label htmlFor="timeLimit">Time Limit (minutes)</Label>
                    <Input
                      id="timeLimit"
                      type="number"
                      min="5"
                      max="120"
                      value={config.timeLimit || 30}
                      onChange={(e) => setConfig(prev => ({ 
                        ...prev, 
                        timeLimit: parseInt(e.target.value) || 30 
                      }))}
                      className="mt-2 w-32"
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Configuration Summary */}
          <div className="lg:col-span-1">
            <Card className="sticky top-8">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Info className="w-5 h-5" />
                  Session Summary
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-sm font-medium text-gray-700">Questions</p>
                  <p className="text-2xl font-bold text-blue-600">{config.questionCount}</p>
                </div>

                <Separator />

                <div>
                  <p className="text-sm font-medium text-gray-700 mb-2">Question Types</p>
                  <div className="flex flex-wrap gap-1">
                    {config.questionTypes.map(type => (
                      <Badge key={type} variant="secondary" className="text-xs">
                        {QUESTION_TYPES.find(t => t.value === type)?.label}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-sm font-medium text-gray-700 mb-2">Difficulties</p>
                  <div className="flex flex-wrap gap-1">
                    {config.difficulties.map(difficulty => {
                      const difficultyConfig = DIFFICULTIES.find(d => d.value === difficulty)
                      return (
                        <Badge key={difficulty} className={difficultyConfig?.color}>
                          {difficultyConfig?.label}
                        </Badge>
                      )
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-sm font-medium text-gray-700">Practice Mode</p>
                  <p className="text-sm text-gray-600">
                    {PRACTICE_MODES.find(m => m.value === config.practiceMode)?.label}
                  </p>
                </div>

                {config.practiceMode === 'timed' && (
                  <div>
                    <p className="text-sm font-medium text-gray-700">Time Limit</p>
                    <p className="text-sm text-gray-600">{config.timeLimit} minutes</p>
                  </div>
                )}

                <Separator />

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span>Random Order</span>
                    <span className={config.randomOrder ? 'text-green-600' : 'text-gray-400'}>
                      {config.randomOrder ? 'On' : 'Off'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span>Explanations</span>
                    <span className={config.showExplanations ? 'text-green-600' : 'text-gray-400'}>
                      {config.showExplanations ? 'On' : 'Off'}
                    </span>
                  </div>
                </div>

                <Button 
                  onClick={handleStartPractice}
                  className="w-full mt-6"
                  size="lg"
                  disabled={config.questionTypes.length === 0 || config.difficulties.length === 0}
                >
                  <Play className="w-5 h-5 mr-2" />
                  Start Practice
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function PracticeConfigPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading practice configuration...</p>
        </div>
      </div>
    }>
      <PracticeConfigContent />
    </Suspense>
  )
}