'use client'

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { 
  Trophy, 
  Target, 
  Clock, 
  BarChart3, 
  Home, 
  RotateCcw,
  TrendingUp,
  CheckCircle,
  XCircle
} from 'lucide-react'

function PracticeResultsContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const [activeSessionError, setActiveSessionError] = useState<string | null>(null)
  
  const accuracy = parseFloat(searchParams.get('accuracy') || '0')
  const correct = parseInt(searchParams.get('correct') || '0')
  const total = parseInt(searchParams.get('total') || '0')
  const timeElapsed = parseInt(searchParams.get('timeElapsed') || '0')
  const sessionId = searchParams.get('sessionId')

  // Safety check: Verify session is actually completed if sessionId is provided
  useEffect(() => {
    if (sessionId) {
      const verifySessionCompletion = async () => {
        try {
          const response = await fetch(`/api/debug/session-status?sessionId=${sessionId}`)
          if (response.ok) {
            const { session } = await response.json()
            
            if (session && session.status === 'ACTIVE') {
              const errorMsg = `🚨 CRITICAL ERROR: Session ${sessionId} is still ACTIVE on results page! This should be impossible.`
              console.error(errorMsg)
              setActiveSessionError(errorMsg)
              
              // This is a serious data integrity issue - log it prominently
              console.error('Session details:', session)
              console.error('This indicates the session completion process failed')
            } else if (session && session.status === 'COMPLETED') {
              console.log(`✅ Session ${sessionId} is properly COMPLETED`)
            }
          }
        } catch (error) {
          console.warn('Could not verify session status:', error)
        }
      }
      
      verifySessionCompletion()
    }
  }, [sessionId])

  const formatTime = (ms: number) => {
    const seconds = Math.floor(ms / 1000)
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
  }

  const getAccuracyColor = (accuracy: number) => {
    if (accuracy >= 90) return 'text-green-600'
    if (accuracy >= 75) return 'text-blue-600'
    if (accuracy >= 60) return 'text-yellow-600'
    return 'text-red-600'
  }

  const getAccuracyMessage = (accuracy: number) => {
    if (accuracy >= 90) return 'Excellent work! You have mastered this topic.'
    if (accuracy >= 75) return 'Great job! You have a solid understanding.'
    if (accuracy >= 60) return 'Good effort! Keep practicing to improve.'
    return 'Keep studying! More practice will help you improve.'
  }

  const getGradeLevel = (accuracy: number) => {
    if (accuracy >= 90) return 'A'
    if (accuracy >= 80) return 'B'
    if (accuracy >= 70) return 'C'
    if (accuracy >= 60) return 'D'
    return 'F'
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Critical Error Alert */}
        {activeSessionError && (
          <div className="mb-8 p-6 bg-red-100 border border-red-400 rounded-lg">
            <div className="flex items-center gap-3">
              <XCircle className="w-6 h-6 text-red-600" />
              <div>
                <h3 className="text-lg font-semibold text-red-800">Data Integrity Error</h3>
                <p className="text-red-700 text-sm mt-1">
                  {activeSessionError}
                </p>
                <p className="text-red-600 text-xs mt-2">
                  Please report this issue. The session should have been marked as COMPLETED before reaching this results page.
                </p>
              </div>
            </div>
          </div>
        )}
        
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-4">
            <Trophy className="w-12 h-12 text-yellow-500" />
            <h1 className="text-4xl font-bold text-gray-900">Practice Complete!</h1>
          </div>
          <p className="text-lg text-gray-600">
            Great job on completing your practice session. Here's how you did:
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {/* Accuracy */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Accuracy</CardTitle>
              <Target className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${getAccuracyColor(accuracy)}`}>
                {accuracy.toFixed(1)}%
              </div>
              <p className="text-xs text-muted-foreground">
                Grade: {getGradeLevel(accuracy)}
              </p>
            </CardContent>
          </Card>

          {/* Questions Answered */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Questions</CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{correct}/{total}</div>
              <p className="text-xs text-muted-foreground">
                Correct answers
              </p>
            </CardContent>
          </Card>

          {/* Time Elapsed */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Time</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatTime(timeElapsed)}</div>
              <p className="text-xs text-muted-foreground">
                Total time
              </p>
            </CardContent>
          </Card>

          {/* Average per Question */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg Time</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {total > 0 ? formatTime(Math.floor(timeElapsed / total)) : '0:00'}
              </div>
              <p className="text-xs text-muted-foreground">
                Per question
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Detailed Results */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5" />
              Session Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {/* Accuracy Message */}
              <div className={`p-4 rounded-lg ${accuracy >= 75 ? 'bg-green-50 border border-green-200' : 'bg-yellow-50 border border-yellow-200'}`}>
                <div className="flex items-center gap-2 mb-2">
                  {accuracy >= 75 ? (
                    <CheckCircle className="w-5 h-5 text-green-600" />
                  ) : (
                    <XCircle className="w-5 h-5 text-yellow-600" />
                  )}
                  <span className={`font-semibold ${accuracy >= 75 ? 'text-green-800' : 'text-yellow-800'}`}>
                    Performance Assessment
                  </span>
                </div>
                <p className={accuracy >= 75 ? 'text-green-700' : 'text-yellow-700'}>
                  {getAccuracyMessage(accuracy)}
                </p>
              </div>

              {/* Quick Stats */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <span className="text-sm font-medium">Questions Attempted</span>
                  <Badge variant="secondary">{total}</Badge>
                </div>
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <span className="text-sm font-medium">Correct Answers</span>
                  <Badge className="bg-green-100 text-green-800">{correct}</Badge>
                </div>
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <span className="text-sm font-medium">Incorrect Answers</span>
                  <Badge className="bg-red-100 text-red-800">{total - correct}</Badge>
                </div>
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <span className="text-sm font-medium">Session Duration</span>
                  <Badge variant="outline">{formatTime(timeElapsed)}</Badge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Button
            onClick={() => router.push('/practice')}
            variant="outline"
            className="flex items-center gap-2"
          >
            <Home className="w-4 h-4" />
            Back to Practice
          </Button>
          <Button
            onClick={() => router.back()}
            className="flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            Practice Again
          </Button>
        </div>
      </div>
    </div>
  )
}

export default function PracticeResultsPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading results...</p>
        </div>
      </div>
    }>
      <PracticeResultsContent />
    </Suspense>
  )
}