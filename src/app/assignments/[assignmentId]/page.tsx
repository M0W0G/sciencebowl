'use client'

import { useState, useEffect, use } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { 
  BookOpen, 
  Clock, 
  Target, 
  Users,
  CheckCircle,
  XCircle,
  ChevronLeft,
  AlertCircle,
  Calendar,
  Trophy,
  Eye
} from 'lucide-react'

interface Assignment {
  id: string
  title: string
  description?: string
  dueDate?: string
  createdAt: string
  status: string
  settings: {
    questionCount: number
    timeLimit?: number
    categoryId?: string
  }
  team: {
    id: string
    name: string
    userRole: string
  }
  submissions: Array<{
    id: string
    score: number
    timeSpent: number
    submittedAt: string
    user: {
      id: string
      name: string
      email: string
    }
    answers: Array<{
      questionId: string
      question: {
        text: string
        correctAnswer: string
        category: {
          name: string
        }
      }
      answer: string
      isCorrect: boolean
      pointsEarned: number
    }>
  }>
  questions: Array<{
    id: string
    text: string
    correctAnswer: string
    category: {
      name: string
    }
  }>
  totalPoints: number
}

export default function AssignmentDetailsPage({ params }: { params: Promise<{ assignmentId: string }> }) {
  const router = useRouter()
  const resolvedParams = use(params)
  
  const [assignment, setAssignment] = useState<Assignment | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState('overview')
  const [selectedStudent, setSelectedStudent] = useState<string>('')

  useEffect(() => {
    fetchAssignmentDetails()
  }, [resolvedParams.assignmentId])

  const fetchAssignmentDetails = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/assignments/${resolvedParams.assignmentId}`)
      
      if (response.ok) {
        const data = await response.json()
        setAssignment(data.assignment)
      } else {
        const error = await response.json()
        setError(error.message || 'Failed to load assignment details')
      }
    } catch (error) {
      console.error('Error fetching assignment:', error)
      setError('Failed to load assignment details')
    } finally {
      setLoading(false)
    }
  }

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
  }

  const getAccuracyColor = (accuracy: number) => {
    if (accuracy >= 80) return 'text-green-600'
    if (accuracy >= 60) return 'text-yellow-600'
    return 'text-red-600'
  }

  const startAssignment = async () => {
    try {
      const response = await fetch(`/api/assignments/${resolvedParams.assignmentId}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      })
      
      if (response.ok) {
        const data = await response.json()
        router.push(`/assignments/${resolvedParams.assignmentId}/session?sessionId=${data.session.id}`)
      } else {
        const error = await response.json()
        alert(error.message || 'Failed to start assignment')
      }
    } catch (error) {
      console.error('Error starting assignment:', error)
      alert('Failed to start assignment')
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-center min-h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        </div>
      </div>
    )
  }

  if (error || !assignment) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <AlertCircle className="w-12 h-12 text-red-500 mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Error</h3>
              <p className="text-gray-600 mb-6">{error}</p>
              <Button onClick={() => router.back()}>
                Go Back
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  const isTeacher = assignment.team.userRole && 
    ['OWNER', 'TEACHER', 'ADMIN'].includes(assignment.team.userRole)
  
  const averageScore = assignment.submissions.length > 0 
    ? assignment.submissions.reduce((sum, s) => sum + s.score, 0) / assignment.submissions.length
    : 0
  
  const averageAccuracy = assignment.totalPoints > 0 
    ? (averageScore / assignment.totalPoints) * 100
    : 0

  const selectedSubmission = selectedStudent 
    ? assignment.submissions.find(s => s.user.id === selectedStudent)
    : null

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              onClick={() => router.back()}
              className="flex items-center gap-2"
            >
              <ChevronLeft className="w-4 h-4" />
              Back
            </Button>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{assignment.title}</h1>
              <div className="flex items-center gap-2 mt-1">
                <Badge variant="secondary">{assignment.team.name}</Badge>
                <Badge className={assignment.status === 'PUBLISHED' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}>
                  {assignment.status}
                </Badge>
              </div>
            </div>
          </div>
          
          {!isTeacher && (
            <Button onClick={startAssignment} className="flex items-center gap-2">
              <BookOpen className="w-4 h-4" />
              Start Assignment
            </Button>
          )}
        </div>

        {/* Assignment Info */}
        {assignment.description && (
          <Card className="mb-6">
            <CardContent className="py-4">
              <p className="text-gray-700">{assignment.description}</p>
            </CardContent>
          </Card>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Questions</CardTitle>
              <Target className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{assignment.settings.questionCount}</div>
              <p className="text-xs text-muted-foreground">
                {assignment.totalPoints} total points
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Submissions</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{assignment.submissions.length}</div>
              <p className="text-xs text-muted-foreground">
                Student responses
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Average Score</CardTitle>
              <Trophy className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${getAccuracyColor(averageAccuracy)}`}>
                {averageAccuracy.toFixed(1)}%
              </div>
              <p className="text-xs text-muted-foreground">
                {averageScore.toFixed(1)}/{assignment.totalPoints} points
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Time Limit</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {assignment.settings.timeLimit ? formatTime(assignment.settings.timeLimit) : 'No limit'}
              </div>
              <p className="text-xs text-muted-foreground">
                {assignment.dueDate ? 
                  `Due ${new Date(assignment.dueDate).toLocaleDateString()}` : 
                  'No due date'
                }
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="submissions">Submissions</TabsTrigger>
            {isTeacher && <TabsTrigger value="student-view">Student View</TabsTrigger>}
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Assignment Details */}
              <Card>
                <CardHeader>
                  <CardTitle>Assignment Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label>Created</Label>
                    <p className="text-sm text-gray-600">{new Date(assignment.createdAt).toLocaleString()}</p>
                  </div>
                  <div>
                    <Label>Status</Label>
                    <Badge className={assignment.status === 'PUBLISHED' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}>
                      {assignment.status}
                    </Badge>
                  </div>
                  <div>
                    <Label>Questions</Label>
                    <p className="text-sm text-gray-600">{assignment.settings.questionCount} questions, {assignment.totalPoints} points total</p>
                  </div>
                  {assignment.settings.timeLimit && (
                    <div>
                      <Label>Time Limit</Label>
                      <p className="text-sm text-gray-600">{formatTime(assignment.settings.timeLimit)}</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Recent Submissions */}
              <Card>
                <CardHeader>
                  <CardTitle>Recent Submissions</CardTitle>
                </CardHeader>
                <CardContent>
                  {assignment.submissions.length === 0 ? (
                    <p className="text-gray-600 text-center py-4">No submissions yet</p>
                  ) : (
                    <div className="space-y-3">
                      {assignment.submissions.slice(0, 5).map((submission) => {
                        const accuracy = (submission.score / assignment.totalPoints) * 100
                        return (
                          <div key={submission.id} className="flex items-center justify-between p-3 border rounded-lg">
                            <div>
                              <p className="font-medium">{submission.user.name}</p>
                              <p className="text-sm text-gray-600">
                                {new Date(submission.submittedAt).toLocaleString()}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className={`font-medium ${getAccuracyColor(accuracy)}`}>
                                {accuracy.toFixed(1)}%
                              </p>
                              <p className="text-sm text-gray-600">
                                {formatTime(submission.timeSpent)}
                              </p>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Submissions Tab */}
          <TabsContent value="submissions" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>{isTeacher ? 'All Submissions' : 'My Submission'}</CardTitle>
              </CardHeader>
              <CardContent>
                {assignment.submissions.length === 0 ? (
                  <p className="text-gray-600 text-center py-8">
                    {isTeacher ? 'No submissions yet' : 'You haven\'t submitted this assignment yet'}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {assignment.submissions.map((submission) => {
                      const accuracy = (submission.score / assignment.totalPoints) * 100
                      return (
                        <div key={submission.id} className="flex items-center justify-between p-4 border rounded-lg">
                          <div className="flex-1">
                            <div className="flex items-center gap-3">
                              <div>
                                <p className="font-medium">{submission.user.name}</p>
                                <p className="text-sm text-gray-600">{submission.user.email}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-4 mt-2 text-sm text-gray-600">
                              <span>Submitted: {new Date(submission.submittedAt).toLocaleString()}</span>
                              <span>Time: {formatTime(submission.timeSpent)}</span>
                            </div>
                          </div>
                          <div className="text-right mr-4">
                            <p className={`text-lg font-bold ${getAccuracyColor(accuracy)}`}>
                              {accuracy.toFixed(1)}%
                            </p>
                            <p className="text-sm text-gray-600">
                              {submission.score}/{assignment.totalPoints} points
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => router.push(`/assignments/${assignment.id}/results?submissionId=${submission.id}`)}
                          >
                            <Eye className="w-4 h-4 mr-1" />
                            View
                          </Button>
                        </div>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Student View Tab (Teachers only) */}
          {isTeacher && (
            <TabsContent value="student-view" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Student Answer Review</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-6">
                    {/* Student Selection */}
                    <div className="space-y-2">
                      <Label htmlFor="student-select">Select Student</Label>
                      <Select value={selectedStudent} onValueChange={setSelectedStudent}>
                        <SelectTrigger id="student-select" className="w-full md:w-[300px]">
                          <SelectValue placeholder="Choose a student to view answers" />
                        </SelectTrigger>
                        <SelectContent>
                          {assignment.submissions.map((submission) => (
                            <SelectItem key={submission.user.id} value={submission.user.id}>
                              <div className="flex items-center justify-between w-full">
                                <span>{submission.user.name}</span>
                                <span className="text-xs text-gray-500 ml-2">
                                  ({((submission.score / assignment.totalPoints) * 100).toFixed(1)}%)
                                </span>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Student Answers */}
                    {selectedSubmission ? (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                          <div>
                            <h3 className="font-medium">{selectedSubmission.user.name}</h3>
                            <p className="text-sm text-gray-600">
                              Score: {selectedSubmission.score}/{assignment.totalPoints} 
                              ({((selectedSubmission.score / assignment.totalPoints) * 100).toFixed(1)}%)
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm text-gray-600">
                              Time: {formatTime(selectedSubmission.timeSpent)}
                            </p>
                            <p className="text-sm text-gray-600">
                              Submitted: {new Date(selectedSubmission.submittedAt).toLocaleString()}
                            </p>
                          </div>
                        </div>

                        {selectedSubmission.answers.map((answer, index) => (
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
                                <span className="text-sm font-medium text-gray-600">Student Answer:</span>
                                <span className={`text-sm ${answer.isCorrect ? 'text-green-700' : 'text-red-700'}`}>
                                  {answer.answer || '(No answer provided)'}
                                </span>
                              </div>
                              
                              <div className="flex items-start gap-2">
                                <span className="text-sm font-medium text-gray-600">Correct Answer:</span>
                                <span className="text-sm text-green-700">{answer.question.correctAnswer}</span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-12">
                        <Eye className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                        <p className="text-gray-500">Select a student to view their answers</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          )}
        </Tabs>
      </div>
    </div>
  )
}