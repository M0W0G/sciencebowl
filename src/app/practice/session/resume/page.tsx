'use client'

import { useState, useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { 
  ChevronLeft, 
  Eye, 
  CheckCircle, 
  XCircle, 
  Clock,
  Target,
  PlayCircle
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

interface SessionData {
  id: string
  sessionId?: string
  categoryName: string
  categoryId: string
  sessionType: string
  questionsAnswered: number
  correctAnswers: number
  startedAt: string
  configuration: any
  attempts: {
    questionId: string
    isCorrect: boolean
    submittedAnswer: string
    responseTime?: number
  }[]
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

function SessionResumeContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  
  const [sessionData, setSessionData] = useState<SessionData | null>(null)
  const [questions, setQuestions] = useState<Question[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [resuming, setResuming] = useState(false)

  useEffect(() => {
    loadSessionData()
  }, [searchParams])

  const loadSessionData = async () => {
    try {
      setLoading(true)
      const sessionId = searchParams.get('sessionId')
      
      if (!sessionId) {
        throw new Error('Session ID is required')
      }

      // Get session data from the dedicated resume endpoint
      const sessionResponse = await fetch(`/api/practice/session/resume?sessionId=${sessionId}`)
      if (!sessionResponse.ok) {
        const errorData = await sessionResponse.json()
        throw new Error(errorData.message || 'Failed to load session data')
      }
      
      const sessionData = await sessionResponse.json()
      setSessionData(sessionData.sessionData)

      // Get questions for this session
      const questionsResponse = await fetch('/api/practice/questions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          categoryId: searchParams.get('categoryId') || '',
          questionCount: parseInt(searchParams.get('questionCount') || '10'),
          questionTypes: (searchParams.get('questionTypes') || 'TOSSUP').split(','),
          difficulties: (searchParams.get('difficulties') || 'EASY,MEDIUM,HARD,VERY_HARD').split(','),
          practiceMode: searchParams.get('practiceMode') || 'flashcard',
          randomOrder: searchParams.get('randomOrder') === 'true',
          showExplanations: searchParams.get('showExplanations') === 'true',
        }),
      })

      if (questionsResponse.ok) {
        const questionsData = await questionsResponse.json()
        setQuestions(questionsData)
      }

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load session data')
    } finally {
      setLoading(false)
    }
  }

  const handleResumeSession = async () => {
    if (!sessionData) return
    
    setResuming(true)
    
    try {
      // Call the resume endpoint to prepare the session
      const resumeResponse = await fetch('/api/practice/session/resume', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId: sessionData.id
        })
      })
      
      if (!resumeResponse.ok) {
        const errorData = await resumeResponse.json()
        throw new Error(errorData.message || 'Failed to resume session')
      }
      
      // Navigate to the practice session with resume parameters
      const params = new URLSearchParams({
        sessionId: sessionData.id,
        categoryId: sessionData.categoryId,
        questionCount: sessionData.configuration?.questionCount?.toString() || '10',
        questionTypes: sessionData.configuration?.questionTypes?.join(',') || 'TOSSUP',
        difficulties: sessionData.configuration?.difficulties?.join(',') || 'EASY,MEDIUM,HARD,VERY_HARD',
        practiceMode: sessionData.sessionType?.toLowerCase() || 'flashcard',
        randomOrder: sessionData.configuration?.randomizeQuestions?.toString() || 'true',
        showExplanations: sessionData.configuration?.showExplanations?.toString() || 'true',
        resume: 'true'
      })
      
      router.push(`/practice/session?${params.toString()}`)
      
    } catch (err) {
      console.error('Failed to resume session:', err)
      setError(err instanceof Error ? err.message : 'Failed to resume session. Please try again.')
    } finally {
      setResuming(false)
    }
  }

  const formatTime = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMinutes = Math.floor(diffMs / (1000 * 60))
    
    if (diffMinutes < 60) {
      return `${diffMinutes} minutes ago`
    } else if (diffMinutes < 1440) {
      return `${Math.floor(diffMinutes / 60)} hours ago`
    } else {
      return `${Math.floor(diffMinutes / 1440)} days ago`
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading session data...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 flex items-center justify-center">
        <div className="text-center">
          <XCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Error Loading Session</h2>
          <p className="text-gray-600 mb-4">{error}</p>
          <Button onClick={() => router.push('/practice')}>
            Return to Practice
          </Button>
        </div>
      </div>
    )
  }

  if (!sessionData) {
    return null
  }

  const progress = sessionData.questionsAnswered > 0 
    ? (sessionData.questionsAnswered / (sessionData.configuration?.questionCount || 10)) * 100 
    : 0
  const accuracy = sessionData.questionsAnswered > 0 
    ? (sessionData.correctAnswers / sessionData.questionsAnswered) * 100 
    : 0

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
              Back to Practice
            </Button>
            
            <div className="flex items-center gap-2">
              <Target className="w-5 h-5 text-blue-600" />
              <span className="font-semibold text-lg">Resume Practice Session</span>
            </div>
          </div>
        </div>

        {/* Session Summary Card */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PlayCircle className="w-6 h-6 text-blue-600" />
              Active Session in {sessionData.categoryName}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {/* Session Info */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-blue-50 p-4 rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <Target className="w-5 h-5 text-blue-600" />
                    <span className="font-semibold text-blue-800">Progress</span>
                  </div>
                  <p className="text-2xl font-bold text-blue-700">
                    {sessionData.questionsAnswered}/{sessionData.configuration?.questionCount || 10}
                  </p>
                  <p className="text-sm text-blue-600">questions answered</p>
                </div>
                
                <div className="bg-green-50 p-4 rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                    <span className="font-semibold text-green-800">Accuracy</span>
                  </div>
                  <p className="text-2xl font-bold text-green-700">
                    {Math.round(accuracy)}%
                  </p>
                  <p className="text-sm text-green-600">
                    {sessionData.correctAnswers} correct
                  </p>
                </div>
                
                <div className="bg-orange-50 p-4 rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <Clock className="w-5 h-5 text-orange-600" />
                    <span className="font-semibold text-orange-800">Started</span>
                  </div>
                  <p className="text-lg font-bold text-orange-700">
                    {formatTime(sessionData.startedAt)}
                  </p>
                  <p className="text-sm text-orange-600">
                    {sessionData.sessionType.toLowerCase()} mode
                  </p>
                </div>
              </div>

              {/* Progress Bar */}
              <div>
                <div className="flex justify-between text-sm text-gray-600 mb-2">
                  <span>Session Progress</span>
                  <span>{Math.round(progress)}%</span>
                </div>
                <Progress value={progress} className="h-3" />
              </div>

              {/* Session Details */}
              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-semibold mb-3">Session Configuration</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-600">Question Types:</span>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {sessionData.configuration?.questionTypes?.map((type: string) => (
                        <Badge key={type} variant="outline" className="text-xs">
                          {type}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="text-gray-600">Difficulties:</span>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {sessionData.configuration?.difficulties?.map((diff: string) => (
                        <Badge key={diff} variant="outline" className="text-xs">
                          {diff}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Resume Button */}
              <div className="flex justify-center">
                <Button
                  onClick={handleResumeSession}
                  disabled={resuming}
                  size="lg"
                  className="flex items-center gap-2"
                >
                  {resuming ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                      Resuming Session...
                    </>
                  ) : (
                    <>
                      <PlayCircle className="w-5 h-5" />
                      Resume Practice Session
                    </>
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default function SessionResumePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading session data...</p>
        </div>
      </div>
    }>
      <SessionResumeContent />
    </Suspense>
  )
}