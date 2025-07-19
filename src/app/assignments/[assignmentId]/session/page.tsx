'use client'

import { useState, useEffect, useCallback, use } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { 
  Clock, 
  ChevronLeft, 
  ChevronRight, 
  CheckCircle, 
  AlertCircle,
  BookOpen,
  Timer,
  ArrowLeft
} from 'lucide-react'

interface AssignmentSession {
  id: string
  startedAt: string
  timeLimit?: number
  assignment: {
    id: string
    title: string
    description?: string
    teamName: string
    questionCount: number
    settings: {
      showExplanations: boolean
      allowMultipleAttempts: boolean
      timeLimit?: number
    }
  }
  questions: Array<{
    id: string
    text: string
    difficulty: string
    questionType: string
    category: { name: string }
    orderIndex: number
    pointValue: number
    hasMultipleAnswers: boolean
    hasBonusParts: boolean
    bonusPartsCount: number
  }>
}

export default function AssignmentSessionPage({ params }: { params: Promise<{ assignmentId: string }> }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const sessionId = searchParams.get('sessionId')
  const resolvedParams = use(params)

  const [session, setSession] = useState<AssignmentSession | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [sessionStartTime, setSessionStartTime] = useState<number>(0)

  useEffect(() => {
    if (sessionId) {
      loadSession()
    } else {
      setError('No session ID provided')
      setLoading(false)
    }
  }, [sessionId])

  // Timer effect
  useEffect(() => {
    if (!session?.assignment.settings.timeLimit || timeRemaining === null) return

    const timer = setInterval(() => {
      setTimeRemaining(prev => {
        if (prev === null || prev <= 0) {
          // Time's up - auto submit
          handleSubmitAssignment()
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [session, timeRemaining])

  const loadSession = async () => {
    try {
      setLoading(true)
      // For now, we'll get session data from the start API response
      // In a real implementation, you'd have a separate endpoint to get session details
      const response = await fetch(`/api/assignments/${resolvedParams.assignmentId}/start`, {
        method: 'POST'
      })

      if (response.ok) {
        const data = await response.json()
        setSession(data.session)
        setSessionStartTime(new Date(data.session.startedAt).getTime())
        
        if (data.session.timeLimit) {
          setTimeRemaining(data.session.timeLimit)
        }
      } else {
        const error = await response.json()
        setError(error.message || 'Failed to load assignment session')
      }
    } catch (error) {
      console.error('Error loading session:', error)
      setError('Failed to load assignment session')
    } finally {
      setLoading(false)
    }
  }

  const handleAnswerChange = (questionId: string, answer: string) => {
    setAnswers(prev => ({
      ...prev,
      [questionId]: answer
    }))
  }

  const handleSubmitAssignment = async () => {
    if (submitting) return

    try {
      setSubmitting(true)
      
      // Calculate time spent
      const currentTime = Date.now()
      const timeSpent = Math.floor((currentTime - sessionStartTime) / 1000)

      const response = await fetch(`/api/assignments/${resolvedParams.assignmentId}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          answers,
          timeSpent
        })
      })

      if (response.ok) {
        const data = await response.json()
        router.push(`/assignments/${resolvedParams.assignmentId}/results?submissionId=${data.submission.id}`)
      } else {
        const error = await response.json()
        alert(error.message || 'Failed to submit assignment')
        setSubmitting(false)
      }
    } catch (error) {
      console.error('Error submitting assignment:', error)
      alert('Failed to submit assignment')
      setSubmitting(false)
    }
  }

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const currentQuestion = session?.questions[currentQuestionIndex]
  const progress = session ? ((currentQuestionIndex + 1) / session.questions.length) * 100 : 0
  const answeredCount = Object.keys(answers).length

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (error || !session) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <AlertCircle className="w-16 h-16 text-red-500 mb-4" />
            <h3 className="text-2xl font-bold text-gray-900 mb-2">Error</h3>
            <p className="text-gray-600 mb-6">{error}</p>
            <Button onClick={() => router.back()}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Go Back
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-4 py-3">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-blue-600" />
              <h1 className="text-lg font-semibold">{session.assignment.title}</h1>
            </div>
            <Badge variant="outline">{session.assignment.teamName}</Badge>
          </div>
          
          <div className="flex items-center gap-4">
            {timeRemaining !== null && (
              <div className="flex items-center gap-2 text-sm">
                <Timer className="w-4 h-4" />
                <span className={timeRemaining < 300 ? 'text-red-600 font-semibold' : ''}>
                  {formatTime(timeRemaining)}
                </span>
              </div>
            )}
            <Button
              onClick={handleSubmitAssignment}
              disabled={submitting}
              className="bg-green-600 hover:bg-green-700"
            >
              {submitting ? 'Submitting...' : 'Submit Assignment'}
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6">
        {/* Progress */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium">
              Question {currentQuestionIndex + 1} of {session.questions.length}
            </span>
            <span className="text-sm text-gray-600">
              {answeredCount} of {session.questions.length} answered
            </span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>

        {/* Question */}
        {currentQuestion && (
          <Card className="mb-6">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CardTitle className="text-lg">Question {currentQuestion.orderIndex}</CardTitle>
                  <Badge className="bg-gray-100 text-gray-800">
                    {currentQuestion.category.name}
                  </Badge>
                  <Badge variant="outline">
                    {currentQuestion.difficulty}
                  </Badge>
                </div>
                <div className="text-sm text-gray-600">
                  {currentQuestion.pointValue} points
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-lg leading-relaxed">
                {currentQuestion.text}
              </div>
              
              <div>
                <Input
                  placeholder="Enter your answer..."
                  value={answers[currentQuestion.id] || ''}
                  onChange={(e) => handleAnswerChange(currentQuestion.id, e.target.value)}
                  className="text-lg"
                />
                <p className="text-sm text-gray-500 mt-1">
                  Type your answer and press Enter or use the navigation buttons
                </p>
              </div>

              {answers[currentQuestion.id] && (
                <div className="flex items-center gap-2 text-green-600">
                  <CheckCircle className="w-4 h-4" />
                  <span className="text-sm">Answer saved</span>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Navigation */}
        <div className="flex items-center justify-between">
          <Button
            variant="outline"
            onClick={() => setCurrentQuestionIndex(Math.max(0, currentQuestionIndex - 1))}
            disabled={currentQuestionIndex === 0}
          >
            <ChevronLeft className="w-4 h-4 mr-2" />
            Previous
          </Button>

          <div className="flex gap-2">
            {session.questions.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentQuestionIndex(index)}
                className={`w-8 h-8 rounded-full text-sm font-medium border ${
                  index === currentQuestionIndex
                    ? 'bg-blue-600 text-white border-blue-600'
                    : answers[session.questions[index].id]
                    ? 'bg-green-100 text-green-800 border-green-300'
                    : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
                }`}
              >
                {index + 1}
              </button>
            ))}
          </div>

          <Button
            variant="outline"
            onClick={() => setCurrentQuestionIndex(Math.min(session.questions.length - 1, currentQuestionIndex + 1))}
            disabled={currentQuestionIndex === session.questions.length - 1}
          >
            Next
            <ChevronRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      </div>
    </div>
  )
}