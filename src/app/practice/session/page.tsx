'use client'

import { useState, useEffect, useRef, Suspense } from 'react'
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
import { ShortAnswerInput } from '@/components/short-answer-input'
import { PracticeAIChat } from '@/components/practice-ai-chat'
import { useUser } from '@auth0/nextjs-auth0/client'
import { GuestSessionManager } from '@/lib/guest-session'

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
  sessionId: string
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
    includeSubcategories?: boolean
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
  const { user, isLoading: authLoading } = useUser()
  
  const [session, setSession] = useState<PracticeSession | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [timeElapsed, setTimeElapsed] = useState(0)
  const [activeTimeSpent, setActiveTimeSpent] = useState(0)
  const [questionStartTime, setQuestionStartTime] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [completingSession, setCompletingSession] = useState(false)
  const [activeSessionError, setActiveSessionError] = useState<any>(null)
  const [abandoningSession, setAbandoningSession] = useState(false)
  const [resumingSession, setResumingSession] = useState(false)
  const [submissionError, setSubmissionError] = useState<string | null>(null)
  const [submissionSuccess, setSubmissionSuccess] = useState(false)
  const [isGuest, setIsGuest] = useState(false)
  
  // Refs to track timeouts for cleanup
  const successTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const errorTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      if (successTimeoutRef.current) {
        clearTimeout(successTimeoutRef.current)
      }
      if (errorTimeoutRef.current) {
        clearTimeout(errorTimeoutRef.current)
      }
    }
  }, [])

  useEffect(() => {
    // Wait for auth to load before initializing session
    if (!authLoading) {
      initializePracticeSession()
    }
  }, [searchParams, authLoading, user])

  // Track active time only when user is actively answering questions
  useEffect(() => {
    if (!session || session.showAnswer) return

    const interval = setInterval(() => {
      setTimeElapsed(Date.now() - session.startTime)
      
      // Track active time for the current question
      if (questionStartTime) {
        const currentQuestionTime = Date.now() - questionStartTime
        // Update active time (this will be cumulative across all questions)
      }
    }, 1000)

    return () => clearInterval(interval)
  }, [session, questionStartTime])

  // Start timing when a new question is shown or session is first created
  useEffect(() => {
    if (session && !session.showAnswer) {
      console.log('Starting timer for question', session.currentIndex)
      setQuestionStartTime(Date.now())
    }
  }, [session?.currentIndex, session?.showAnswer, session?.sessionId])

  // Periodically update session time on server for accuracy
  useEffect(() => {
    if (!session) return

    const timeUpdateInterval = setInterval(async () => {
      try {
        console.log(`🕐 Updating session time: ${Math.floor(timeElapsed / 1000)} seconds`)
        
        const response = await fetch('/api/practice/session/update-time', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            sessionId: session.sessionId,
            currentTimeSpent: timeElapsed
          }),
        })
        
        if (response.ok) {
          const result = await response.json()
          console.log('✅ Time update successful:', result.timeSpent, 'seconds')
        } else {
          const error = await response.json()
          console.warn('⚠️ Time update failed:', error.message)
        }
      } catch (error) {
        console.warn('⚠️ Time update network error:', error)
      }
    }, 30000) // Update every 30 seconds

    return () => clearInterval(timeUpdateInterval)
  }, [session, timeElapsed])

  // Handle page unload to warn about unsaved changes and attempt to save state
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (session && session.userResponses.some(r => r !== null)) {
        // Try to synchronously update session time using sendBeacon
        try {
          const data = JSON.stringify({
            sessionId: session.sessionId,
            currentTimeSpent: timeElapsed
          })
          
          // Use sendBeacon for reliable data transmission during page unload
          navigator.sendBeacon('/api/practice/session/update-time', data)
        } catch (error) {
          console.debug('Failed to update time on page unload:', error)
        }
        
        // Show warning dialog
        const message = 'You have an active practice session. Your progress may be lost if you leave now.'
        e.preventDefault()
        e.returnValue = message
        return message
      }
    }

    // Add event listener for beforeunload
    window.addEventListener('beforeunload', handleBeforeUnload)
    
    // Cleanup
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [session, timeElapsed])

  const initializePracticeSession = async () => {
    try {
      setLoading(true)
      
      // Check if this is a resume request
      const isResume = searchParams.get('resume') === 'true'
      const existingSessionId = searchParams.get('sessionId')
      
      if (isResume && existingSessionId) {
        // Resume existing session
        await resumeExistingSession(existingSessionId)
        return
      }
      
      // Parse configuration from URL params for new session
      const config = {
        categoryId: searchParams.get('categoryId') || '',
        questionCount: parseInt(searchParams.get('questionCount') || '10'),
        questionTypes: (searchParams.get('questionTypes') || 'TOSSUP').split(','),
        difficulties: (searchParams.get('difficulties') || 'EASY,MEDIUM,HARD,VERY_HARD').split(','),
        practiceMode: (searchParams.get('practiceMode') || 'flashcard') as 'flashcard' | 'timed' | 'adaptive',
        randomOrder: searchParams.get('randomOrder') === 'true',
        showExplanations: searchParams.get('showExplanations') === 'true',
        timeLimit: searchParams.get('timeLimit') ? parseInt(searchParams.get('timeLimit')!) : undefined,
        includeSubcategories: searchParams.get('includeSubcategories') === 'true'
      }

      // Determine if this is a guest session (no authenticated user)
      const isGuestSession = !user
      setIsGuest(isGuestSession)
      
      // Start analytics session with timeout
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 15000) // 15 second timeout
      
      console.log(`🚀 Starting new ${isGuestSession ? 'guest' : 'authenticated'} practice session...`)
      
      // Use different endpoints for guest vs authenticated users
      const sessionEndpoint = isGuestSession ? '/api/practice/guest/start' : '/api/practice/session/start'
      
      const sessionResponse = await fetch(sessionEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          categoryId: config.categoryId,
          sessionType: config.practiceMode.toUpperCase(),
          configuration: {
            questionCount: config.questionCount,
            questionTypes: config.questionTypes,
            difficulties: config.difficulties,
            randomizeQuestions: config.randomOrder,
            showExplanations: config.showExplanations,
            timeLimit: config.timeLimit
          }
        }),
        signal: controller.signal
      }).finally(() => {
        clearTimeout(timeoutId)
      })

      if (!sessionResponse.ok) {
        const errorData = await sessionResponse.json()
        
        // Handle active session error differently
        if (sessionResponse.status === 409 && errorData.error === 'Active session exists') {
          console.log('⚠️ Active session detected:', errorData.activeSessionId)
          setActiveSessionError(errorData)
          setLoading(false)
          return
        }
        
        // More specific error messages
        if (sessionResponse.status === 400) {
          throw new Error(`Invalid request: ${errorData.message || 'Please check your session configuration'}`)
        } else if (sessionResponse.status === 500) {
          throw new Error('Server error - please try again in a moment')
        } else {
          throw new Error(errorData.message || 'Failed to start practice session')
        }
      }

      const { sessionId, startedAt, isGuest: isGuestResponse } = await sessionResponse.json()
      console.log('✅ Session created successfully:', sessionId, 'started at:', startedAt)

      // Fetch questions from API
      const questionsResponse = await fetch('/api/practice/questions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(config),
      })

      if (!questionsResponse.ok) {
        const errorData = await questionsResponse.json()
        throw new Error(errorData.error || 'Failed to fetch practice questions')
      }

      const questions = await questionsResponse.json()
      
      // Use the actual database startedAt timestamp for accurate timing
      const sessionStartTime = new Date(startedAt).getTime()
      
      const newSession = {
        sessionId,
        questions,
        currentIndex: 0,
        showAnswer: false,
        userResponses: new Array(questions.length).fill(null),
        startTime: sessionStartTime,
        config
      }
      
      // If this is a guest session, save it to localStorage
      if (isGuestResponse) {
        GuestSessionManager.saveSession({
          sessionId,
          categoryId: config.categoryId,
          sessionType: config.practiceMode.toUpperCase(),
          configuration: {
            questionCount: config.questionCount,
            questionTypes: config.questionTypes,
            difficulties: config.difficulties,
            randomizeQuestions: config.randomOrder,
            showExplanations: config.showExplanations,
            timeLimit: config.timeLimit
          },
          startedAt: startedAt,
          questions,
          userResponses: new Array(questions.length).fill(null),
          currentIndex: 0,
          timeSpent: 0,
          status: 'ACTIVE'
        })
      }
      
      setSession(newSession)
    } catch (err) {
      console.error('❌ Session initialization error:', err)
      
      // Handle different types of errors
      if (err instanceof Error) {
        if (err.name === 'AbortError') {
          setError('Request timed out - please check your connection and try again')
        } else if (err.message.includes('fetch')) {
          setError('Network error - please check your connection')
        } else {
          setError(err.message)
        }
      } else {
        setError('Failed to initialize practice session')
      }
    } finally {
      setLoading(false)
    }
  }

  const resumeExistingSession = async (sessionId: string) => {
    try {
      // Get session data
      const sessionResponse = await fetch(`/api/practice/session/resume?sessionId=${sessionId}`)
      if (!sessionResponse.ok) {
        const errorData = await sessionResponse.json()
        throw new Error(errorData.message || 'Failed to resume session')
      }
      
      const { sessionData } = await sessionResponse.json()
      
      // Fetch questions for this session
      const config = sessionData.configuration
      const questionsResponse = await fetch('/api/practice/questions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          categoryId: sessionData.categoryId,
          questionCount: config.questionCount,
          questionTypes: config.questionTypes,
          difficulties: config.difficulties,
          practiceMode: sessionData.sessionType.toLowerCase(),
          includeSubcategories: config.includeSubcategories,
          randomOrder: config.randomizeQuestions,
          showExplanations: config.showExplanations,
          timeLimit: config.timeLimit
        }),
      })
      
      if (!questionsResponse.ok) {
        const errorData = await questionsResponse.json()
        throw new Error(errorData.error || 'Failed to fetch practice questions')
      }
      
      const questions = await questionsResponse.json()
      
      // Reconstruct user responses from attempts
      const userResponses = new Array(questions.length).fill(null)
      sessionData.attempts.forEach((attempt: any) => {
        const questionIndex = questions.findIndex((q: any) => q.id === attempt.questionId)
        if (questionIndex !== -1) {
          userResponses[questionIndex] = attempt.isCorrect ? 'correct' : 'incorrect'
        }
      })
      
      // Calculate current index (first unanswered question)
      let currentIndex = userResponses.findIndex((response) => response === null)
      if (currentIndex === -1) {
        currentIndex = userResponses.length - 1 // All questions answered
      }
      
      // Set up session with proper time tracking using database timestamp
      const sessionStartTime = new Date(sessionData.startedAt).getTime()
      
      setSession({
        sessionId: sessionData.id,
        questions,
        currentIndex,
        showAnswer: false,
        userResponses,
        startTime: sessionStartTime,
        config: {
          categoryId: sessionData.categoryId,
          questionCount: config.questionCount,
          questionTypes: config.questionTypes,
          difficulties: config.difficulties,
          practiceMode: sessionData.sessionType.toLowerCase() as 'flashcard' | 'timed' | 'adaptive',
          randomOrder: config.randomizeQuestions,
          showExplanations: config.showExplanations,
          timeLimit: config.timeLimit
        }
      })
      
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resume session')
    }
  }

  const handleShowAnswer = () => {
    if (!session) return
    setSession(prev => ({ ...prev!, showAnswer: true }))
  }

  const handleUserResponse = async (response: 'correct' | 'incorrect' | boolean) => {
    // Normalize boolean responses to strings
    const normalizedResponse = typeof response === 'boolean' 
      ? (response ? 'correct' : 'incorrect') 
      : response
    if (!session || submitting) return
    
    setSubmitting(true)
    setSubmissionError(null)
    setSubmissionSuccess(false)
    
    const newResponses = [...session.userResponses]
    newResponses[session.currentIndex] = normalizedResponse
    
    // Calculate response time for this question
    const responseTime = questionStartTime ? Date.now() - questionStartTime : 0
    
    // Add this question's time to active time spent
    if (questionStartTime) {
      console.log(`Adding ${responseTime}ms to active time. Previous: ${activeTimeSpent}ms`)
      setActiveTimeSpent(prev => {
        const newTotal = prev + responseTime
        console.log(`New active time total: ${newTotal}ms`)
        return newTotal
      })
    } else {
      console.log('Warning: questionStartTime is null, not tracking time for this response')
    }
    const currentQuestion = session.questions[session.currentIndex]
    
    // For guest sessions, only update local storage
    if (isGuest) {
      GuestSessionManager.recordAttempt(session.currentIndex, normalizedResponse === 'correct')
      GuestSessionManager.updateTimeSpent(activeTimeSpent + responseTime)
      setSubmissionSuccess(true)
      // Clear success message after 2 seconds
      if (successTimeoutRef.current) {
        clearTimeout(successTimeoutRef.current)
      }
      successTimeoutRef.current = setTimeout(() => setSubmissionSuccess(false), 2000)
    } else {
      // For authenticated users, record to database
      try {
        // Record answer attempt
        const attemptResponse = await fetch('/api/practice/session/attempt', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            sessionId: session.sessionId,
            questionId: currentQuestion.id,
            submittedAnswer: normalizedResponse === 'correct' ? 'self-reported-correct' : 'self-reported-incorrect',
            isCorrect: normalizedResponse === 'correct',
            responseTime: responseTime
          }),
        })

        if (!attemptResponse.ok) {
          const errorData = await attemptResponse.json()
          setSubmissionError(errorData.message || 'Failed to record answer')
          // Still continue with local tracking
        } else {
          setSubmissionSuccess(true)
          // Clear success message after 2 seconds
          if (successTimeoutRef.current) {
            clearTimeout(successTimeoutRef.current)
          }
          successTimeoutRef.current = setTimeout(() => setSubmissionSuccess(false), 2000)
        }
      } catch (err) {
        console.error('Failed to record answer attempt:', err)
        setSubmissionError('Network error - continuing with local tracking')
        // Continue with local tracking even if API fails
      }
    }
    
    setSession(prev => ({
      ...prev!,
      userResponses: newResponses
    }))
    
    setSubmitting(false)
    
    // Clear error after 3 seconds
    if (submissionError) {
      if (errorTimeoutRef.current) {
        clearTimeout(errorTimeoutRef.current)
      }
      errorTimeoutRef.current = setTimeout(() => setSubmissionError(null), 3000)
    }
  }

  const handleNextQuestion = () => {
    if (!session) return
    
    if (session.currentIndex < session.questions.length - 1) {
      const newIndex = session.currentIndex + 1
      setSession(prev => ({
        ...prev!,
        currentIndex: newIndex,
        showAnswer: false,
      }))
      
      // Update guest session if applicable
      if (isGuest) {
        GuestSessionManager.updateCurrentIndex(newIndex)
      }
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
        showAnswer: false,
      }))
    }
  }

  const handleSessionComplete = async () => {
    if (!session || completingSession) return
    
    setCompletingSession(true)
    
    setSubmissionError(null)
    
    try {
      // Calculate final statistics with proper time tracking
      const correctCount = session.userResponses.filter(r => r === 'correct').length
      const totalAnswered = session.userResponses.filter(r => r !== null).length
      const accuracy = totalAnswered > 0 ? (correctCount / totalAnswered) * 100 : 0
      
      // Calculate total active time including any remaining time from current question
      let totalActiveTime = activeTimeSpent
      if (questionStartTime && !session.showAnswer) {
        const remainingTime = Date.now() - questionStartTime
        console.log(`Adding remaining time for current question: ${remainingTime}ms`)
        totalActiveTime += remainingTime
      }
      
      // Use total active time instead of state for accuracy
      const finalTimeSpent = Math.floor(totalActiveTime / 1000) // in seconds
      
      console.log(`🏁 Completing session:`, {
        sessionId: session.sessionId,
        activeTimeSpentMs: activeTimeSpent,
        totalActiveTimeMs: totalActiveTime,
        finalTimeSpentSeconds: finalTimeSpent,
        questionsAnswered: totalAnswered,
        correctAnswers: correctCount
      })
      
      if (finalTimeSpent === 0) {
        console.error('❌ WARNING: Final time spent is 0 seconds!')
        console.error('Active time spent (ms):', activeTimeSpent)
        console.error('Total active time (ms):', totalActiveTime)
        console.error('This suggests time tracking is not working properly')
      }
      
      // Handle guest vs authenticated session completion
      if (isGuest) {
        // Complete guest session in localStorage
        GuestSessionManager.completeSession(finalTimeSpent)
        
        // Show success message briefly before navigating
        setSubmissionSuccess(true)
        setSubmissionError(null)
        
        // Navigate to results page with session data
        setTimeout(() => {
          router.push(`/practice/results?sessionId=${session.sessionId}&accuracy=${accuracy.toFixed(1)}&correct=${correctCount}&total=${totalAnswered}&timeElapsed=${finalTimeSpent}&guest=true`)
        }, 500)
      } else {
        // Complete authenticated session in database
        const response = await fetch('/api/practice/session/complete', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            sessionId: session.sessionId,
            finalTimeSpent: finalTimeSpent
          }),
        })
        
        if (response.ok) {
          const sessionData = await response.json()
          // Show success message briefly before navigating
          setSubmissionSuccess(true)
          setSubmissionError(null)
          
          // Navigate to results page with analytics data after brief delay
          setTimeout(() => {
            router.push(`/practice/results?sessionId=${session.sessionId}&accuracy=${accuracy.toFixed(1)}&correct=${correctCount}&total=${totalAnswered}&timeElapsed=${finalTimeSpent}`)
          }, 500)
        } else {
          const errorData = await response.json()
          
          // If session was already completed, treat as success
          if (response.status === 409 && errorData.sessionSummary) {
            setSubmissionSuccess(true)
            setSubmissionError(null)
            setTimeout(() => {
              router.push(`/practice/results?sessionId=${session.sessionId}&accuracy=${accuracy.toFixed(1)}&correct=${correctCount}&total=${totalAnswered}&timeElapsed=${finalTimeSpent}`)
            }, 500)
          } else {
            // Only show error for actual failures
            setSubmissionError(errorData.message || 'Failed to complete session')
            // Still navigate after showing error
            setTimeout(() => {
              router.push(`/practice/results?sessionId=${session.sessionId}&accuracy=${accuracy.toFixed(1)}&correct=${correctCount}&total=${totalAnswered}&timeElapsed=${finalTimeSpent}`)
            }, 2000)
          }
        }
      }
    } catch (err) {
      console.error('Failed to complete session:', err)
      setSubmissionError('Network error - session data may not be saved')
      
      // Calculate stats for fallback
      const correctCount = session.userResponses.filter(r => r === 'correct').length
      const totalAnswered = session.userResponses.filter(r => r !== null).length
      const accuracy = totalAnswered > 0 ? (correctCount / totalAnswered) * 100 : 0
      // Calculate total active time for fallback
      let totalActiveTime = activeTimeSpent
      if (questionStartTime && !session.showAnswer) {
        totalActiveTime += Date.now() - questionStartTime
      }
      const finalTimeSpent = Math.floor(totalActiveTime / 1000)
      
      // Navigate to results page with local data as fallback after delay
      setTimeout(() => {
        router.push(`/practice/results?accuracy=${accuracy.toFixed(1)}&correct=${correctCount}&total=${totalAnswered}&timeElapsed=${finalTimeSpent}`)
      }, 2000)
    } finally {
      setCompletingSession(false)
    }
  }

  const handleAbandonActiveSession = async () => {
    if (!activeSessionError || abandoningSession) return
    
    setAbandoningSession(true)
    
    try {
      const response = await fetch('/api/practice/session/abandon', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId: activeSessionError.activeSessionId
        }),
      })
      
      if (response.ok) {
        // Clear the error and try to initialize again
        setActiveSessionError(null)
        setError(null)
        initializePracticeSession()
      } else {
        const errorData = await response.json()
        setError(`Failed to abandon session: ${errorData.message}`)
      }
    } catch (err) {
      console.error('Failed to abandon session:', err)
      setError('Failed to abandon active session. Please try again.')
    } finally {
      setAbandoningSession(false)
    }
  }

  const handleResumeActiveSession = async () => {
    if (!activeSessionError || resumingSession) return
    
    setResumingSession(true)
    
    try {
      // Clear the error and resume the session directly
      setActiveSessionError(null)
      setError(null)
      
      // Resume the existing session
      await resumeExistingSession(activeSessionError.activeSessionId)
      
    } catch (err) {
      console.error('Failed to resume session:', err)
      setError('Failed to resume active session. Please try again.')
    } finally {
      setResumingSession(false)
    }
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

  if (activeSessionError) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 flex items-center justify-center">
        <div className="max-w-md mx-auto text-center p-6">
          <div className="bg-orange-100 border border-orange-200 rounded-lg p-6 mb-6">
            <div className="flex items-center justify-center w-12 h-12 bg-orange-200 rounded-full mx-auto mb-4">
              <Clock className="w-6 h-6 text-orange-600" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Active Session Found</h2>
            <p className="text-gray-600 mb-4">{activeSessionError.message}</p>
            
            {activeSessionError.sessionDetails && (
              <div className="bg-white rounded-lg p-4 mb-4 text-sm">
                <div className="flex justify-between mb-2">
                  <span className="text-gray-500">Category:</span>
                  <span className="font-medium">{activeSessionError.sessionDetails.categoryName}</span>
                </div>
                <div className="flex justify-between mb-2">
                  <span className="text-gray-500">Questions Answered:</span>
                  <span className="font-medium">{activeSessionError.sessionDetails.questionsAnswered}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Started:</span>
                  <span className="font-medium">
                    {new Date(activeSessionError.sessionDetails.startedAt).toLocaleTimeString()}
                  </span>
                </div>
              </div>
            )}
          </div>
          
          <div className="space-y-3">
            <Button 
              onClick={handleResumeActiveSession}
              disabled={resumingSession}
              className="w-full"
              variant="default"
            >
              {resumingSession ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Resuming Session...
                </>
              ) : (
                'Resume Active Session'
              )}
            </Button>
            
            <Button 
              onClick={handleAbandonActiveSession}
              disabled={abandoningSession}
              className="w-full"
              variant="destructive"
            >
              {abandoningSession ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Abandoning Session...
                </>
              ) : (
                'Abandon Session & Start New'
              )}
            </Button>
            
            <Button 
              onClick={() => router.push('/practice')}
              variant="outline"
              className="w-full"
            >
              Return to Practice Selection
            </Button>
          </div>
          
          <p className="text-xs text-gray-500 mt-4">
            Abandoning a session will not save any progress from that session.
          </p>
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
      {/* Completion Overlay */}
      {completingSession && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center">
          <div className="bg-white rounded-lg p-8 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <h3 className="text-xl font-semibold mb-2">Saving Your Session</h3>
            <p className="text-gray-600">Recording your results and calculating statistics...</p>
            {submissionSuccess && (
              <p className="text-green-600 mt-2">✅ Session saved successfully!</p>
            )}
          </div>
        </div>
      )}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              onClick={() => {
                // For guest sessions, save current state before exiting
                if (isGuest && session) {
                  GuestSessionManager.updateTimeSpent(activeTimeSpent)
                }
                router.push('/practice')
              }}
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
                {/* Debug info */}
                <div className="text-xs text-gray-500">
                  Question Type: {currentQuestion.questionType}
                </div>
                {(currentQuestion.questionType === 'SHORT_ANSWER' || session.config.questionTypes.includes('SHORT_ANSWER')) ? (
                  /* Short Answer with Auto-grading */
                  <ShortAnswerInput
                    correctAnswer={currentQuestion.answer}
                    onResponse={handleUserResponse}
                    disabled={submitting}
                    hasResponded={session.userResponses[session.currentIndex] !== null}
                    userResponse={session.userResponses[session.currentIndex]}
                  />
                ) : (
                  /* Traditional Show Answer for other question types */
                  <>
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
                      <div className="space-y-3">
                        <div className="flex gap-4 justify-center">
                          <Button
                            variant={session.userResponses[session.currentIndex] === 'correct' ? 'default' : 'outline'}
                            onClick={() => handleUserResponse('correct')}
                            disabled={submitting || session.userResponses[session.currentIndex] !== null}
                            className="flex items-center gap-2"
                          >
                            {submitting ? (
                              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                            ) : (
                              <CheckCircle className="w-5 h-5" />
                            )}
                            I got it right
                          </Button>
                          <Button
                            variant={session.userResponses[session.currentIndex] === 'incorrect' ? 'destructive' : 'outline'}
                            onClick={() => handleUserResponse('incorrect')}
                            disabled={submitting || session.userResponses[session.currentIndex] !== null}
                            className="flex items-center gap-2"
                          >
                            {submitting ? (
                              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current"></div>
                            ) : (
                              <XCircle className="w-5 h-5" />
                            )}
                            I got it wrong
                          </Button>
                        </div>
                        
                        {/* Submission Feedback Messages */}
                        {submissionError && (
                          <div className="bg-orange-100 border border-orange-200 rounded-lg p-3 text-sm text-orange-800 text-center">
                            {submissionError}
                          </div>
                        )}
                        
                        {submissionSuccess && (
                          <div className="bg-green-100 border border-green-200 rounded-lg p-3 text-sm text-green-800 text-center">
                            Response recorded successfully!
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
                
                {/* Session Completion Error */}
                {completingSession && submissionError && (
                  <div className="bg-orange-100 border border-orange-200 rounded-lg p-3 text-sm text-orange-800 text-center">
                    {submissionError}
                  </div>
                )}

                {/* Navigation */}
                {session.userResponses[session.currentIndex] && (
                  <div className="flex justify-between items-center pt-4">
                    <Button
                      variant="outline"
                      onClick={handlePreviousQuestion}
                      disabled={session.currentIndex === 0 || submitting || completingSession}
                    >
                      Previous
                    </Button>
                    
                    <Button
                      onClick={handleNextQuestion}
                      disabled={submitting || completingSession}
                      className="flex items-center gap-2"
                    >
                      {completingSession ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                          Saving...
                        </>
                      ) : (
                        session.currentIndex === session.questions.length - 1 ? 'Finish' : 'Next'
                      )}
                    </Button>
                  </div>
                )}
              </div>

              {/* AI Chat Component */}
              <PracticeAIChat
                question={currentQuestion.prompt}
                answer={currentQuestion.answer}
                isEnabled={session.userResponses[session.currentIndex] !== null}
                className="mt-6"
              />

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