'use client'

import { useState, useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { 
  ChevronLeft, 
  RotateCcw, 
  Eye, 
  EyeOff, 
  CheckCircle, 
  XCircle, 
  Clock,
  Target,
  BarChart3
} from 'lucide-react'

interface Question {
  id: string
  prompt: string
  answer: string
  questionType: 'TOSSUP' | 'BONUS' | 'MULTIPLE_CHOICE' | 'SHORT_ANSWER'
  difficulty: 'EASY' | 'MEDIUM' | 'HARD' | 'VERY_HARD'
  category: {
    name: string
    topicPath: string
  }
  sourceSet?: string
  year?: number
  metadata?: any
}

interface PracticeSession {
  questions: Question[]
  currentIndex: number
  showAnswer: boolean
  userResponses: ('correct' | 'incorrect' | null)[]
  startTime: number
  config: {
    categoryId: string
    questionCount: number
    questionTypes: string[]
    difficulties: string[]
    practiceMode: 'flashcard' | 'timed' | 'adaptive'
    randomOrder: boolean
    showExplanations: boolean
    timeLimit?: number
  }
}

const DifficultyBadge = ({ difficulty }: { difficulty: Question['difficulty'] }) => {
  const colors = {
    EASY: 'bg-green-100 text-green-800',
    MEDIUM: 'bg-yellow-100 text-yellow-800', 
    HARD: 'bg-orange-100 text-orange-800',
    VERY_HARD: 'bg-red-100 text-red-800'
  }
  
  return (
    <Badge className={colors[difficulty]}>
      {difficulty}
    </Badge>
  )
}

function PracticeSessionContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  
  const [session, setSession] = useState<PracticeSession | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [timeElapsed, setTimeElapsed] = useState(0)

  useEffect(() => {
    initializePracticeSession()
  }, [searchParams])

  useEffect(() => {
    if (!session) return

    const interval = setInterval(() => {
      setTimeElapsed(Date.now() - session.startTime)
    }, 1000)

    return () => clearInterval(interval)
  }, [session])

  const initializePracticeSession = async () => {
    try {
      setLoading(true)
      
      // Parse configuration from URL params
      const config = {
        categoryId: searchParams.get('categoryId') || '',
        questionCount: parseInt(searchParams.get('questionCount') || '10'),
        questionTypes: (searchParams.get('questionTypes') || 'TOSSUP').split(','),
        difficulties: (searchParams.get('difficulties') || 'EASY,MEDIUM,HARD,VERY_HARD').split(','),
        practiceMode: (searchParams.get('practiceMode') || 'flashcard') as 'flashcard' | 'timed' | 'adaptive',
        randomOrder: searchParams.get('randomOrder') === 'true',
        showExplanations: searchParams.get('showExplanations') === 'true',
        timeLimit: searchParams.get('timeLimit') ? parseInt(searchParams.get('timeLimit')!) : undefined
      }

      // Fetch questions from API
      const response = await fetch('/api/practice/questions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(config),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to fetch practice questions')
      }

      const questions = await response.json()
      
      setSession({
        questions,
        currentIndex: 0,
        showAnswer: false,
        userResponses: new Array(questions.length).fill(null),
        startTime: Date.now(),
        config
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to initialize practice session')
    } finally {
      setLoading(false)
    }
  }

  const handleShowAnswer = () => {
    if (!session) return
    setSession(prev => ({ ...prev!, showAnswer: true }))
  }

  const handleUserResponse = (response: 'correct' | 'incorrect') => {
    if (!session) return
    
    const newResponses = [...session.userResponses]
    newResponses[session.currentIndex] = response
    
    setSession(prev => ({
      ...prev!,
      userResponses: newResponses
    }))
  }

  const handleNextQuestion = () => {
    if (!session) return
    
    if (session.currentIndex < session.questions.length - 1) {
      setSession(prev => ({
        ...prev!,
        currentIndex: prev!.currentIndex + 1,
        showAnswer: false
      }))
    } else {
      // Session complete
      handleSessionComplete()
    }
  }

  const handlePreviousQuestion = () => {
    if (!session) return
    
    if (session.currentIndex > 0) {
      setSession(prev => ({
        ...prev!,
        currentIndex: prev!.currentIndex - 1,
        showAnswer: false
      }))
    }
  }

  const handleSessionComplete = () => {
    // Calculate final statistics
    const correctCount = session!.userResponses.filter(r => r === 'correct').length
    const totalAnswered = session!.userResponses.filter(r => r !== null).length
    const accuracy = totalAnswered > 0 ? (correctCount / totalAnswered) * 100 : 0
    
    // Navigate to results page
    router.push(`/practice/results?accuracy=${accuracy.toFixed(1)}&correct=${correctCount}&total=${totalAnswered}&timeElapsed=${timeElapsed}`)
  }

  const formatTime = (ms: number) => {
    const seconds = Math.floor(ms / 1000)
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading your practice session...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 flex items-center justify-center">
        <div className="text-center">
          <XCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Session Error</h2>
          <p className="text-gray-600 mb-4">{error}</p>
          <Button onClick={() => router.push('/practice')}>
            Return to Practice
          </Button>
        </div>
      </div>
    )
  }

  if (!session) {
    return null
  }

  const currentQuestion = session.questions[session.currentIndex]
  const progress = ((session.currentIndex + 1) / session.questions.length) * 100
  const correctCount = session.userResponses.filter(r => r === 'correct').length
  const totalAnswered = session.userResponses.filter(r => r !== null).length

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              onClick={() => router.push('/practice')}
              className="flex items-center gap-2"
            >
              <ChevronLeft className="w-4 h-4" />
              Exit Practice
            </Button>
            
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Target className="w-5 h-5 text-blue-600" />
                <span className="font-medium">
                  Question {session.currentIndex + 1} of {session.questions.length}
                </span>
              </div>
              
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-green-600" />
                <span className="font-medium">{formatTime(timeElapsed)}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-sm text-gray-600">
              Accuracy: {totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : 0}%
            </div>
            <div className="text-sm text-gray-600">
              {correctCount}/{totalAnswered} correct
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mb-6">
          <Progress value={progress} className="h-2" />
        </div>

        {/* Question Card */}
        <Card className="mb-6">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <span className="text-blue-600">{currentQuestion.questionType}</span>
                <DifficultyBadge difficulty={currentQuestion.difficulty} />
              </CardTitle>
              <Badge variant="outline">{currentQuestion.category.name}</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {/* Question */}
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-lg leading-relaxed">{currentQuestion.prompt}</p>
              </div>

              {/* Answer Section */}
              <div className="space-y-4">
                {session.showAnswer ? (
                  <div className="bg-green-50 border border-green-200 p-4 rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <CheckCircle className="w-5 h-5 text-green-600" />
                      <span className="font-semibold text-green-800">Answer:</span>
                    </div>
                    <p className="text-green-700 text-lg">{currentQuestion.answer}</p>
                  </div>
                ) : (
                  <Button 
                    onClick={handleShowAnswer}
                    className="w-full"
                    size="lg"
                  >
                    <Eye className="w-5 h-5 mr-2" />
                    Show Answer
                  </Button>
                )}

                {/* User Response Buttons */}
                {session.showAnswer && (
                  <div className="flex gap-4 justify-center">
                    <Button
                      variant={session.userResponses[session.currentIndex] === 'correct' ? 'default' : 'outline'}
                      onClick={() => handleUserResponse('correct')}
                      className="flex items-center gap-2"
                    >
                      <CheckCircle className="w-5 h-5" />
                      I got it right
                    </Button>
                    <Button
                      variant={session.userResponses[session.currentIndex] === 'incorrect' ? 'destructive' : 'outline'}
                      onClick={() => handleUserResponse('incorrect')}
                      className="flex items-center gap-2"
                    >
                      <XCircle className="w-5 h-5" />
                      I got it wrong
                    </Button>
                  </div>
                )}

                {/* Navigation */}
                {session.userResponses[session.currentIndex] && (
                  <div className="flex justify-between items-center pt-4">
                    <Button
                      variant="outline"
                      onClick={handlePreviousQuestion}
                      disabled={session.currentIndex === 0}
                    >
                      Previous
                    </Button>
                    
                    <Button
                      onClick={handleNextQuestion}
                      className="flex items-center gap-2"
                    >
                      {session.currentIndex === session.questions.length - 1 ? 'Finish' : 'Next'}
                    </Button>
                  </div>
                )}
              </div>

              {/* Additional Info */}
              {currentQuestion.sourceSet && (
                <div className="text-sm text-gray-500 border-t pt-4">
                  Source: {currentQuestion.sourceSet} ({currentQuestion.year})
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default function PracticeSessionPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading your practice session...</p>
        </div>
      </div>
    }>
      <PracticeSessionContent />
    </Suspense>
  )
}