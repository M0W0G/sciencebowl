'use client'

import { useState, useEffect, use } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { 
  Trophy, 
  Clock, 
  Target, 
  CheckCircle,
  XCircle,
  ChevronLeft,
  AlertCircle
} from 'lucide-react'

interface SubmissionResult {
  id: string
  score: number
  timeSpent: number
  submittedAt: string
  assignment: {
    id: string
    title: string
    totalQuestions: number
    totalPoints: number
  }
  answers: Array<{
    questionId: string
    question: {
      text: string
      correctAnswer: string
      explanation?: string
      category: {
        name: string
      }
    }
    answer: string
    isCorrect: boolean
    pointsEarned: number
  }>
}

export default function AssignmentResultsPage({ params }: { params: Promise<{ assignmentId: string }> }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const resolvedParams = use(params)
  const submissionId = searchParams.get('submissionId')
  
  const [submission, setSubmission] = useState<SubmissionResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (submissionId) {
      fetchSubmissionDetails()
    } else {
      setError('No submission ID provided')
      setLoading(false)
    }
  }, [submissionId])

  const fetchSubmissionDetails = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/assignments/${resolvedParams.assignmentId}/submissions/${submissionId}`)
      
      if (response.ok) {
        const data = await response.json()
        setSubmission(data.submission)
      } else {
        const error = await response.json()
        setError(error.message || 'Failed to load submission details')
      }
    } catch (error) {
      console.error('Error fetching submission:', error)
      setError('Failed to load submission details')
    } finally {
      setLoading(false)
    }
  }

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 py-8">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-center min-h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        </div>
      </div>
    )
  }

  if (error || !submission) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 py-8">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <AlertCircle className="w-12 h-12 text-red-500 mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Error</h3>
              <p className="text-gray-600 mb-6">{error}</p>
              <Button onClick={() => router.push(`/assignments/${resolvedParams.assignmentId}`)}>
                Back to Assignment
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  const accuracy = (submission.score / submission.assignment.totalPoints) * 100
  const correctAnswers = submission.answers.filter(a => a.isCorrect).length

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <Button
            variant="outline"
            onClick={() => router.push(`/assignments/${resolvedParams.assignmentId}`)}
            className="flex items-center gap-2"
          >
            <ChevronLeft className="w-4 h-4" />
            Back to Assignment
          </Button>
        </div>

        {/* Results Summary */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="text-2xl text-center">
              {submission.assignment.title} - Results
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
              {/* Score */}
              <div className="text-center">
                <Trophy className="w-12 h-12 mx-auto mb-2 text-yellow-500" />
                <h3 className="text-3xl font-bold text-gray-900">
                  {submission.score}/{submission.assignment.totalPoints}
                </h3>
                <p className="text-gray-600">Points Earned</p>
              </div>

              {/* Accuracy */}
              <div className="text-center">
                <Target className="w-12 h-12 mx-auto mb-2 text-blue-500" />
                <h3 className="text-3xl font-bold text-gray-900">
                  {accuracy.toFixed(1)}%
                </h3>
                <p className="text-gray-600">Accuracy</p>
              </div>

              {/* Time */}
              <div className="text-center">
                <Clock className="w-12 h-12 mx-auto mb-2 text-green-500" />
                <h3 className="text-3xl font-bold text-gray-900">
                  {formatTime(submission.timeSpent)}
                </h3>
                <p className="text-gray-600">Time Spent</p>
              </div>
            </div>

            <Progress value={accuracy} className="h-3 mb-4" />
            
            <div className="text-center text-gray-600">
              {correctAnswers} out of {submission.assignment.totalQuestions} questions answered correctly
            </div>
          </CardContent>
        </Card>

        {/* Question Review */}
        <Card>
          <CardHeader>
            <CardTitle>Question Review</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {submission.answers.map((answer, index) => (
                <div key={answer.questionId} className="border rounded-lg p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="font-medium">Question {index + 1}</span>
                        <Badge variant="secondary" className="text-xs">
                          {answer.question.category.name}
                        </Badge>
                        {answer.isCorrect ? (
                          <Badge className="bg-green-100 text-green-800">
                            <CheckCircle className="w-3 h-3 mr-1" />
                            Correct
                          </Badge>
                        ) : (
                          <Badge className="bg-red-100 text-red-800">
                            <XCircle className="w-3 h-3 mr-1" />
                            Incorrect
                          </Badge>
                        )}
                      </div>
                      <p className="text-gray-700 mb-3">{answer.question.text}</p>
                    </div>
                  </div>

                  <div className="space-y-2 pl-4">
                    <div className="flex items-start gap-2">
                      <span className="text-sm font-medium text-gray-600">Your Answer:</span>
                      <span className={`text-sm ${answer.isCorrect ? 'text-green-700' : 'text-red-700'}`}>
                        {answer.answer || '(No answer provided)'}
                      </span>
                    </div>
                    
                    {!answer.isCorrect && (
                      <div className="flex items-start gap-2">
                        <span className="text-sm font-medium text-gray-600">Correct Answer:</span>
                        <span className="text-sm text-green-700">{answer.question.correctAnswer}</span>
                      </div>
                    )}

                    {answer.question.explanation && (
                      <div className="mt-2 p-3 bg-blue-50 rounded-md">
                        <p className="text-sm text-blue-900">
                          <span className="font-medium">Explanation:</span> {answer.question.explanation}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Action Buttons */}
        <div className="flex justify-center gap-4 mt-8">
          <Button onClick={() => router.push(`/assignments/${resolvedParams.assignmentId}`)}>
            Back to Assignment
          </Button>
          <Button 
            variant="outline"
            onClick={() => router.push('/practice/configure')}
          >
            Practice More
          </Button>
        </div>
      </div>
    </div>
  )
}