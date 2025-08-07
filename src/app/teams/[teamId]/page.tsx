'use client'

import { useState, useEffect, use } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import { 
  Users, 
  Calendar, 
  BookOpen,
  Settings,
  UserPlus,
  Send,
  Trophy,
  Clock,
  CheckCircle,
  AlertCircle,
  ChevronLeft,
  MoreVertical,
  Plus,
  X,
  Edit,
  Trash2,
  BarChart3,
  Eye
} from 'lucide-react'

interface TeamDetails {
  id: string
  name: string
  description?: string
  teamType: 'CLASSROOM' | 'STUDY_GROUP' | 'COMPETITION'
  inviteCode?: string
  isPublic: boolean
  createdAt: string
  userRole: 'OWNER' | 'TEACHER' | 'ADMIN' | 'STUDENT'
  creator: {
    name: string
    email: string
  }
  members: Array<{
    id: string
    role: 'OWNER' | 'TEACHER' | 'ADMIN' | 'STUDENT'
    joinedAt: string
    user: {
      name: string
      email: string
    }
    inviter?: {
      name: string
    }
  }>
  assignments: Array<{
    id: string
    title: string
    dueDate?: string
    createdAt: string
    _count: {
      submissions: number
    }
  }>
  announcements: Array<{
    id: string
    title: string
    content: string
    createdAt: string
    author: {
      name: string
    }
  }>
  counts: {
    members: number
    assignments: number
    announcements: number
  }
}

interface Category {
  id: string
  name: string
  description?: string
  topicPath?: string
  questionCount: number
  children: Category[]
}

const roleConfig = {
  OWNER: { label: 'Owner', color: 'bg-red-100 text-red-800' },
  TEACHER: { label: 'Teacher', color: 'bg-blue-100 text-blue-800' },
  ADMIN: { label: 'Admin', color: 'bg-orange-100 text-orange-800' },
  STUDENT: { label: 'Student', color: 'bg-gray-100 text-gray-800' }
}

export default function TeamDetailsPage({ params }: { params: Promise<{ teamId: string }> }) {
  const router = useRouter()
  const resolvedParams = use(params)
  const [team, setTeam] = useState<TeamDetails | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState('overview')
  
  // Assignment creation dialog state
  const [showAssignmentDialog, setShowAssignmentDialog] = useState(false)
  const [creating, setCreating] = useState(false)
  const [categories, setCategories] = useState<Category[]>([])
  const getDefaultAssignmentForm = () => ({
    title: '',
    description: '',
    dueDate: '',
    settings: {
      categoryId: 'all',
      questionCount: 10,
      timeLimit: 1800, // 30 minutes in seconds
      randomizeQuestions: true,
      questionTypes: ['TOSSUP'] as string[]
    },
    questionSelectionMode: 'AUTO' as 'AUTO' | 'MANUAL',
    selectedQuestionIds: [] as string[]
  })
  
  const [assignmentForm, setAssignmentForm] = useState(getDefaultAssignmentForm())

  // Invitation dialog state
  const [showInviteDialog, setShowInviteDialog] = useState(false)
  const [inviting, setInviting] = useState(false)
  const [inviteForm, setInviteForm] = useState({
    email: '',
    role: 'STUDENT' as 'STUDENT' | 'TEACHER' | 'ADMIN',
    message: ''
  })

  // Assignment management state
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [assignmentToDelete, setAssignmentToDelete] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteOptions, setDeleteOptions] = useState<{
    submissionCount: number
    alternatives: {
      archive: string
      forceDelete: string
    }
  } | null>(null)

  // Announcement dialog state
  const [showAnnouncementDialog, setShowAnnouncementDialog] = useState(false)
  const [postingAnnouncement, setPostingAnnouncement] = useState(false)
  const [announcementForm, setAnnouncementForm] = useState({
    title: '',
    content: ''
  })

  // Assignment editing state
  const [showEditDialog, setShowEditDialog] = useState(false)
  const [editingAssignment, setEditingAssignment] = useState<string | null>(null)
  const [updatingAssignment, setUpdatingAssignment] = useState(false)
  const [editForm, setEditForm] = useState({
    title: '',
    description: '',
    dueDate: '',
    status: 'DRAFT' as 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
  })

  useEffect(() => {
    fetchTeamDetails()
    fetchCategories()
  }, [resolvedParams.teamId])

  const fetchTeamDetails = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/teams/${resolvedParams.teamId}`)
      
      if (response.ok) {
        const data = await response.json()
        setTeam(data.team)
      } else if (response.status === 403) {
        setError('You do not have permission to view this team')
      } else if (response.status === 404) {
        setError('Team not found')
      } else {
        setError('Failed to load team details')
      }
    } catch (error) {
      console.error('Error fetching team details:', error)
      setError('Failed to load team details')
    } finally {
      setLoading(false)
    }
  }

  const fetchCategories = async () => {
    try {
      const response = await fetch('/api/categories')
      if (response.ok) {
        const data = await response.json()
        setCategories(data)
      }
    } catch (error) {
      console.error('Error fetching categories:', error)
    }
  }

  const handleCreateAssignment = async () => {
    try {
      setCreating(true)
      const response = await fetch(`/api/teams/${resolvedParams.teamId}/assignments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...assignmentForm,
          dueDate: assignmentForm.dueDate ? new Date(assignmentForm.dueDate).toISOString() : undefined,
          settings: {
            ...assignmentForm.settings,
            categoryId: assignmentForm.settings.categoryId === 'all' ? undefined : assignmentForm.settings.categoryId
          },
          questionSelectionMode: assignmentForm.questionSelectionMode,
          selectedQuestionIds: assignmentForm.selectedQuestionIds
        })
      })

      if (response.ok) {
        const data = await response.json()
        setShowAssignmentDialog(false)
        setAssignmentForm(getDefaultAssignmentForm())
        fetchTeamDetails() // Refresh team data
        alert(`Assignment "${data.assignment.title}" ${data.assignment.status === 'PUBLISHED' ? 'created and published' : 'saved as draft'} successfully!`)
      } else {
        const error = await response.json()
        alert(error.message || 'Failed to create assignment')
      }
    } catch (error) {
      console.error('Error creating assignment:', error)
      alert('Failed to create assignment')
    } finally {
      setCreating(false)
    }
  }

  // Helper function to get all categories in flat format for the select
  const getFlatCategories = (categories: Category[], level = 0): Array<{id: string, name: string, level: number}> => {
    let result: Array<{id: string, name: string, level: number}> = []
    
    categories.forEach(category => {
      result.push({
        id: category.id,
        name: category.name,
        level
      })
      
      if (category.children.length > 0) {
        result = result.concat(getFlatCategories(category.children, level + 1))
      }
    })
    
    return result
  }

  const handleSendInvitation = async () => {
    try {
      setInviting(true)
      const response = await fetch(`/api/teams/${resolvedParams.teamId}/invitations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(inviteForm)
      })

      if (response.ok) {
        const data = await response.json()
        setShowInviteDialog(false)
        setInviteForm({
          email: '',
          role: 'STUDENT',
          message: ''
        })
        fetchTeamDetails() // Refresh team data
        alert(`Invitation sent to ${inviteForm.email} successfully!`)
      } else {
        const error = await response.json()
        alert(error.message || 'Failed to send invitation')
      }
    } catch (error) {
      console.error('Error sending invitation:', error)
      alert('Failed to send invitation')
    } finally {
      setInviting(false)
    }
  }

  const handlePostAnnouncement = async () => {
    try {
      setPostingAnnouncement(true)
      const response = await fetch(`/api/teams/${resolvedParams.teamId}/announcements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(announcementForm)
      })

      if (response.ok) {
        const data = await response.json()
        setShowAnnouncementDialog(false)
        setAnnouncementForm({ title: '', content: '' })
        fetchTeamDetails() // Refresh team data
        alert('Announcement posted successfully!')
      } else {
        const error = await response.json()
        alert(error.message || 'Failed to post announcement')
      }
    } catch (error) {
      console.error('Error posting announcement:', error)
      alert('Failed to post announcement')
    } finally {
      setPostingAnnouncement(false)
    }
  }

  const handleUpdateAssignment = async () => {
    if (!editingAssignment) return
    
    try {
      setUpdatingAssignment(true)
      const response = await fetch(`/api/assignments/${editingAssignment}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editForm.title,
          description: editForm.description || undefined,
          dueDate: editForm.dueDate || null,
          status: editForm.status
        })
      })

      if (response.ok) {
        const data = await response.json()
        setShowEditDialog(false)
        setEditingAssignment(null)
        setEditForm({ title: '', description: '', dueDate: '', status: 'DRAFT' })
        fetchTeamDetails() // Refresh team data
        alert('Assignment updated successfully!')
      } else {
        const error = await response.json()
        alert(error.message || 'Failed to update assignment')
      }
    } catch (error) {
      console.error('Error updating assignment:', error)
      alert('Failed to update assignment')
    } finally {
      setUpdatingAssignment(false)
    }
  }

  const startAssignment = async (assignmentId: string) => {
    try {
      const response = await fetch(`/api/assignments/${assignmentId}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      })

      if (response.ok) {
        const data = await response.json()
        // Navigate to assignment session
        router.push(`/assignments/${assignmentId}/session?sessionId=${data.session.id}`)
      } else {
        const error = await response.json()
        alert(error.message || 'Failed to start assignment')
      }
    } catch (error) {
      console.error('Error starting assignment:', error)
      alert('Failed to start assignment')
    }
  }

  const deleteAssignment = async (assignmentId: string, action?: 'archive' | 'force') => {
    setDeleting(true)
    try {
      let url = `/api/assignments/${assignmentId}`
      if (action === 'archive') {
        url += '?action=archive'
      } else if (action === 'force') {
        url += '?force=true'
      }

      const response = await fetch(url, {
        method: 'DELETE'
      })
      
      const data = await response.json()
      
      if (response.ok) {
        if (data.action === 'archived') {
          // Update assignment status in local state
          setTeam(prev => prev ? {
            ...prev,
            assignments: prev.assignments.map(a => 
              a.id === assignmentId ? { ...a, status: 'ARCHIVED' } : a
            )
          } : null)
        } else {
          // Remove assignment from local state
          setTeam(prev => prev ? {
            ...prev,
            assignments: prev.assignments.filter(a => a.id !== assignmentId)
          } : null)
        }
        setShowDeleteDialog(false)
        setAssignmentToDelete(null)
        setDeleteOptions(null)
      } else if (response.status === 400 && data.alternatives) {
        // Assignment has submissions, show options
        setDeleteOptions({
          submissionCount: data.submissionCount,
          alternatives: data.alternatives
        })
      } else {
        alert(data.message || 'Failed to delete assignment')
      }
    } catch (error) {
      console.error('Error deleting assignment:', error)
      alert('Failed to delete assignment')
    } finally {
      setDeleting(false)
    }
  }

  const isTeacher = team?.userRole && ['OWNER', 'TEACHER', 'ADMIN'].includes(team.userRole)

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

  if (error || !team) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <AlertCircle className="w-12 h-12 text-red-500 mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Error</h3>
              <p className="text-gray-600 mb-6">{error}</p>
              <Button onClick={() => router.push('/teams')}>
                Back to Teams
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              onClick={() => router.push('/teams')}
              className="flex items-center gap-2"
            >
              <ChevronLeft className="w-4 h-4" />
              Back to Teams
            </Button>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{team.name}</h1>
              <div className="flex items-center gap-2 mt-1">
                <Badge className={roleConfig[team.userRole].color}>
                  {roleConfig[team.userRole].label}
                </Badge>
                <span className="text-gray-600">•</span>
                <span className="text-gray-600">{team.counts.members} members</span>
              </div>
            </div>
          </div>
          
          {isTeacher && (
            <div className="flex gap-3">
              <Button
                onClick={() => router.push(`/teams/${resolvedParams.teamId}/analytics`)}
                variant="outline"
                className="flex items-center gap-2"
              >
                <BarChart3 className="w-4 h-4" />
                Analytics
              </Button>
              <Button
                onClick={() => setShowInviteDialog(true)}
                variant="outline"
                className="flex items-center gap-2"
              >
                <UserPlus className="w-4 h-4" />
                Invite Members
              </Button>
              <Button
                variant="outline"
                className="flex items-center gap-2"
              >
                <Settings className="w-4 h-4" />
                Settings
              </Button>
            </div>
          )}
        </div>

        {/* Team Description */}
        {team.description && (
          <Card className="mb-6">
            <CardContent className="py-4">
              <p className="text-gray-700">{team.description}</p>
            </CardContent>
          </Card>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Members</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{team.counts.members}</div>
              <p className="text-xs text-muted-foreground">
                Active team members
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Assignments</CardTitle>
              <BookOpen className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{team.counts.assignments}</div>
              <p className="text-xs text-muted-foreground">
                Published assignments
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Activity</CardTitle>
              <Trophy className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{team.counts.announcements}</div>
              <p className="text-xs text-muted-foreground">
                Recent announcements
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="assignments">Assignments</TabsTrigger>
            <TabsTrigger value="members">Members</TabsTrigger>
            {isTeacher && <TabsTrigger value="manage">Manage</TabsTrigger>}
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            {/* Recent Assignments */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="w-5 h-5" />
                  Recent Assignments
                </CardTitle>
              </CardHeader>
              <CardContent>
                {team.assignments.length === 0 ? (
                  <p className="text-gray-600 text-center py-8">No assignments yet</p>
                ) : (
                  <div className="space-y-3">
                    {team.assignments.slice(0, 5).map((assignment) => (
                      <div key={assignment.id} className="flex items-center justify-between p-3 border rounded-lg">
                        <div>
                          <h4 className="font-medium">{assignment.title}</h4>
                          <div className="flex items-center gap-2 text-sm text-gray-600">
                            {assignment.dueDate && (
                              <>
                                <Clock className="w-3 h-3" />
                                Due {new Date(assignment.dueDate).toLocaleDateString()}
                              </>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-gray-600">
                            {assignment._count.submissions} submissions
                          </span>
                          <Button 
                            size="sm" 
                            variant="outline"
                            onClick={() => router.push(`/assignments/${assignment.id}`)}
                          >
                            View
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Recent Announcements */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Send className="w-5 h-5" />
                  Announcements
                </CardTitle>
              </CardHeader>
              <CardContent>
                {team.announcements.length === 0 ? (
                  <p className="text-gray-600 text-center py-8">No announcements yet</p>
                ) : (
                  <div className="space-y-4">
                    {team.announcements.map((announcement) => (
                      <div key={announcement.id} className="border-l-4 border-blue-500 pl-4">
                        <h4 className="font-medium">{announcement.title}</h4>
                        <p className="text-gray-600 text-sm mt-1">{announcement.content}</p>
                        <div className="flex items-center gap-2 text-xs text-gray-500 mt-2">
                          <span>{announcement.author.name}</span>
                          <span>•</span>
                          <span>{new Date(announcement.createdAt).toLocaleDateString()}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Assignments Tab */}
          <TabsContent value="assignments" className="space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Assignments</CardTitle>
                {isTeacher && (
                  <Button 
                    onClick={() => setShowAssignmentDialog(true)}
                    className="flex items-center gap-2"
                  >
                    <BookOpen className="w-4 h-4" />
                    Create Assignment
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                {team.assignments.length === 0 ? (
                  <div className="text-center py-8">
                    <BookOpen className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600">No assignments created yet</p>
                    {isTeacher && (
                      <Button 
                        onClick={() => setShowAssignmentDialog(true)}
                        className="mt-4"
                      >
                        Create First Assignment
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {team.assignments.map((assignment) => (
                      <div key={assignment.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50">
                        <div>
                          <h4 className="font-medium">{assignment.title}</h4>
                          <div className="flex items-center gap-4 text-sm text-gray-600 mt-1">
                            <span>Created {new Date(assignment.createdAt).toLocaleDateString()}</span>
                            {assignment.dueDate && (
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                Due {new Date(assignment.dueDate).toLocaleDateString()}
                              </span>
                            )}
                            <span>{assignment._count.submissions} submissions</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {isTeacher ? (
                            <>
                              <Button 
                                variant="outline" 
                                size="sm"
                                onClick={() => router.push(`/assignments/${assignment.id}`)}
                              >
                                <Eye className="w-3 h-3 mr-1" />
                                View
                              </Button>
                              <Button 
                                variant="outline" 
                                size="sm"
                                onClick={() => {
                                  setEditingAssignment(assignment.id)
                                  setEditForm({
                                    title: assignment.title,
                                    description: (assignment as any).description || '',
                                    dueDate: assignment.dueDate ? new Date(assignment.dueDate).toISOString().slice(0, 16) : '',
                                    status: (assignment as any).status || 'DRAFT'
                                  })
                                  setShowEditDialog(true)
                                }}
                              >
                                <Edit className="w-3 h-3 mr-1" />
                                Edit
                              </Button>
                              <Button 
                                variant="outline" 
                                size="sm"
                                onClick={() => {
                                  setAssignmentToDelete(assignment.id)
                                  setShowDeleteDialog(true)
                                }}
                                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                              >
                                <Trash2 className="w-3 h-3 mr-1" />
                                Delete
                              </Button>
                            </>
                          ) : (
                            <Button 
                              variant="outline" 
                              size="sm"
                              onClick={() => startAssignment(assignment.id)}
                            >
                              Start
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Members Tab */}
          <TabsContent value="members" className="space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Team Members</CardTitle>
                {isTeacher && (
                  <Button 
                    onClick={() => setShowInviteDialog(true)}
                    variant="outline" 
                    className="flex items-center gap-2"
                  >
                    <UserPlus className="w-4 h-4" />
                    Invite Members
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {team.members.map((member) => (
                    <div key={member.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center">
                          <span className="text-sm font-medium">
                            {member.user.name.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <div>
                          <h4 className="font-medium">{member.user.name}</h4>
                          <p className="text-sm text-gray-600">{member.user.email}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge className={roleConfig[member.role].color}>
                          {roleConfig[member.role].label}
                        </Badge>
                        <span className="text-xs text-gray-500">
                          Joined {new Date(member.joinedAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Manage Tab (Teachers only) */}
          {isTeacher && (
            <TabsContent value="manage" className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Team Settings</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {team.inviteCode && (
                      <div>
                        <Label>Invite Code</Label>
                        <div className="flex items-center gap-2 mt-1">
                          <code className="bg-gray-100 px-3 py-2 rounded text-sm font-mono flex-1">
                            {team.inviteCode}
                          </code>
                          <Button variant="outline" size="sm">Copy</Button>
                        </div>
                      </div>
                    )}
                    <div>
                      <Label>Team Type</Label>
                      <p className="text-sm text-gray-600 mt-1">{team.teamType}</p>
                    </div>
                    <div>
                      <Label>Created</Label>
                      <p className="text-sm text-gray-600 mt-1">
                        {new Date(team.createdAt).toLocaleDateString()} by {team.creator.name}
                      </p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Quick Actions</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <Button 
                      onClick={() => setShowInviteDialog(true)}
                      className="w-full justify-start" 
                      variant="outline"
                    >
                      <UserPlus className="w-4 h-4 mr-2" />
                      Invite Members
                    </Button>
                    <Button 
                      onClick={() => setShowAssignmentDialog(true)}
                      className="w-full justify-start" 
                      variant="outline"
                    >
                      <BookOpen className="w-4 h-4 mr-2" />
                      Create Assignment
                    </Button>
                    <Button 
                      onClick={() => setShowAnnouncementDialog(true)}
                      className="w-full justify-start" 
                      variant="outline"
                    >
                      <Send className="w-4 h-4 mr-2" />
                      Post Announcement
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          )}
        </Tabs>

        {/* Assignment Creation Dialog */}
        <Dialog open={showAssignmentDialog} onOpenChange={(open) => {
          setShowAssignmentDialog(open)
          if (open) {
            setAssignmentForm(getDefaultAssignmentForm())
          }
        }}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create Assignment</DialogTitle>
              <DialogDescription>
                Create a new practice assignment for your team members.
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-6">
              {/* Basic Information */}
              <div className="space-y-4">
                <div>
                  <Label htmlFor="title">Assignment Title</Label>
                  <Input
                    id="title"
                    placeholder="e.g., Biology Practice Set 1"
                    value={assignmentForm.title}
                    onChange={(e) => setAssignmentForm(prev => ({ ...prev, title: e.target.value }))}
                  />
                </div>
                
                <div>
                  <Label htmlFor="description">Description (Optional)</Label>
                  <Textarea
                    id="description"
                    placeholder="Brief description of the assignment..."
                    value={assignmentForm.description}
                    onChange={(e) => setAssignmentForm(prev => ({ ...prev, description: e.target.value }))}
                  />
                </div>
                
                <div>
                  <Label htmlFor="dueDate">Due Date (Optional)</Label>
                  <Input
                    id="dueDate"
                    type="datetime-local"
                    value={assignmentForm.dueDate}
                    onChange={(e) => setAssignmentForm(prev => ({ ...prev, dueDate: e.target.value }))}
                  />
                </div>
              </div>

              {/* Question Settings */}
              <div className="space-y-4">
                <h4 className="font-medium text-gray-900">Question Settings</h4>
                
                <div>
                  <Label htmlFor="questionSelectionMode">Question Selection Mode</Label>
                  <Select
                    value={assignmentForm.questionSelectionMode}
                    onValueChange={(value) => setAssignmentForm(prev => ({
                      ...prev,
                      questionSelectionMode: value as 'AUTO' | 'MANUAL'
                    }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="AUTO">Auto-generate questions</SelectItem>
                      <SelectItem value="MANUAL">Manually select questions</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-sm text-gray-500 mt-1">
                    Auto-generate will randomly select questions based on your criteria
                  </p>
                </div>

                {assignmentForm.questionSelectionMode === 'AUTO' && (
                  <>
                    <div>
                      <Label htmlFor="category">Category (Optional)</Label>
                  <Select
                    value={assignmentForm.settings.categoryId}
                    onValueChange={(value) => setAssignmentForm(prev => ({
                      ...prev,
                      settings: { ...prev.settings, categoryId: value }
                    }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a category or leave blank for all categories" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Categories</SelectItem>
                      {getFlatCategories(categories).map((category) => (
                        <SelectItem key={category.id} value={category.id}>
                          <div className="flex items-center">
                            <span style={{ marginLeft: `${category.level * 16}px` }}>
                              {category.name}
                            </span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-sm text-gray-500 mt-1">
                    Selecting a category will automatically include all its subcategories. For example, selecting &quot;Fine Arts&quot; will include questions from &quot;Auditory Fine Arts&quot;, &quot;Visual Fine Arts&quot;, etc.
                  </p>
                </div>


                <div>
                  <Label htmlFor="questionCount">Number of Questions</Label>
                  <Input
                    id="questionCount"
                    type="number"
                    min="1"
                    max="100"
                    value={assignmentForm.settings.questionCount}
                    onChange={(e) => {
                      const value = e.target.value
                      if (value === '') {
                        setAssignmentForm(prev => ({
                          ...prev,
                          settings: { ...prev.settings, questionCount: 0 }
                        }))
                      } else {
                        const num = parseInt(value, 10)
                        if (!isNaN(num)) {
                          setAssignmentForm(prev => ({
                            ...prev,
                            settings: { ...prev.settings, questionCount: num }
                          }))
                        }
                      }
                    }}
                    onBlur={(e) => {
                      const num = parseInt(e.target.value, 10) || 10
                      const clampedValue = Math.max(1, Math.min(num, 100))
                      setAssignmentForm(prev => ({
                        ...prev,
                        settings: { ...prev.settings, questionCount: clampedValue }
                      }))
                    }}
                  />
                </div>

                    <div>
                      <Label htmlFor="timeLimit">Time Limit (minutes)</Label>
                      <Input
                        id="timeLimit"
                        type="number"
                        min="1"
                        max="120"
                        value={Math.round(assignmentForm.settings.timeLimit / 60)}
                        onChange={(e) => {
                          const value = e.target.value
                          if (value === '') {
                            setAssignmentForm(prev => ({
                              ...prev,
                              settings: { ...prev.settings, timeLimit: 0 }
                            }))
                          } else {
                            const num = parseInt(value, 10)
                            if (!isNaN(num)) {
                              setAssignmentForm(prev => ({
                                ...prev,
                                settings: { ...prev.settings, timeLimit: num * 60 }
                              }))
                            }
                          }
                        }}
                        onBlur={(e) => {
                          const num = parseInt(e.target.value, 10) || 30
                          const clampedValue = Math.max(1, Math.min(num, 120))
                          setAssignmentForm(prev => ({
                            ...prev,
                            settings: { ...prev.settings, timeLimit: clampedValue * 60 }
                          }))
                        }}
                      />
                      <p className="text-sm text-gray-500 mt-1">Leave blank for no time limit</p>
                    </div>
                  </>
                )}

                {assignmentForm.questionSelectionMode === 'MANUAL' && (
                  <div>
                    <Label>Manual Question Selection</Label>
                    <div className="bg-gray-50 p-4 rounded-lg">
                      <p className="text-sm text-gray-600 mb-2">
                        Manual question selection is coming soon! For now, please use auto-generation.
                      </p>
                      <p className="text-xs text-gray-500">
                        You&apos;ll be able to browse and select specific questions from the database.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Options */}
              <div className="space-y-4">
                <h4 className="font-medium text-gray-900">Options</h4>
                
                <div className="space-y-3">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="randomizeQuestions"
                      checked={assignmentForm.settings.randomizeQuestions}
                      onCheckedChange={(checked) => setAssignmentForm(prev => ({
                        ...prev,
                        settings: { ...prev.settings, randomizeQuestions: !!checked }
                      }))}
                    />
                    <Label htmlFor="randomizeQuestions">Randomize question order</Label>
                  </div>

                </div>
              </div>

            </div>
            
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowAssignmentDialog(false)}>
                Cancel
              </Button>
              <Button 
                onClick={handleCreateAssignment} 
                disabled={creating || !assignmentForm.title.trim()}
              >
                {creating ? 'Creating...' : 'Create Assignment'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Invite Members Dialog */}
        <Dialog open={showInviteDialog} onOpenChange={setShowInviteDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Invite Team Member</DialogTitle>
              <DialogDescription>
                Send an email invitation to add a new member to your team.
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4">
              <div>
                <Label htmlFor="inviteEmail">Email Address</Label>
                <Input
                  id="inviteEmail"
                  type="email"
                  placeholder="member@example.com"
                  value={inviteForm.email}
                  onChange={(e) => setInviteForm(prev => ({ ...prev, email: e.target.value }))}
                />
              </div>
              
              <div>
                <Label htmlFor="inviteRole">Role</Label>
                <Select
                  value={inviteForm.role}
                  onValueChange={(value) => setInviteForm(prev => ({ ...prev, role: value as any }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="STUDENT">Student</SelectItem>
                    <SelectItem value="TEACHER">Teacher</SelectItem>
                    <SelectItem value="ADMIN">Admin</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-sm text-gray-500 mt-1">
                  Teachers can create assignments and manage the team. Students can only participate in assignments.
                </p>
              </div>
              
              <div>
                <Label htmlFor="inviteMessage">Personal Message (Optional)</Label>
                <Textarea
                  id="inviteMessage"
                  placeholder="Add a personal message to your invitation..."
                  value={inviteForm.message}
                  onChange={(e) => setInviteForm(prev => ({ ...prev, message: e.target.value }))}
                  rows={3}
                />
              </div>
            </div>
            
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowInviteDialog(false)}>
                Cancel
              </Button>
              <Button 
                onClick={handleSendInvitation} 
                disabled={inviting || !inviteForm.email.trim()}
              >
                {inviting ? 'Sending...' : 'Send Invitation'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Assignment Dialog */}
        <Dialog open={showEditDialog} onOpenChange={(open) => {
          setShowEditDialog(open)
          if (!open) {
            setEditingAssignment(null)
            setEditForm({ title: '', description: '', dueDate: '', status: 'DRAFT' })
          }
        }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Assignment</DialogTitle>
              <DialogDescription>
                Update assignment details and settings.
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4">
              <div>
                <Label htmlFor="editTitle">Title</Label>
                <Input
                  id="editTitle"
                  value={editForm.title}
                  onChange={(e) => setEditForm(prev => ({ ...prev, title: e.target.value }))}
                  maxLength={200}
                />
              </div>
              
              <div>
                <Label htmlFor="editDescription">Description</Label>
                <Textarea
                  id="editDescription"
                  value={editForm.description}
                  onChange={(e) => setEditForm(prev => ({ ...prev, description: e.target.value }))}
                  rows={3}
                  maxLength={1000}
                />
              </div>
              
              <div>
                <Label htmlFor="editDueDate">Due Date</Label>
                <Input
                  id="editDueDate"
                  type="datetime-local"
                  value={editForm.dueDate}
                  onChange={(e) => setEditForm(prev => ({ ...prev, dueDate: e.target.value }))}
                />
              </div>
              
              <div>
                <Label htmlFor="editStatus">Status</Label>
                <Select
                  value={editForm.status}
                  onValueChange={(value) => setEditForm(prev => ({ ...prev, status: value as any }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="DRAFT">Draft</SelectItem>
                    <SelectItem value="PUBLISHED">Published</SelectItem>
                    <SelectItem value="ARCHIVED">Archived</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowEditDialog(false)}>
                Cancel
              </Button>
              <Button 
                onClick={handleUpdateAssignment} 
                disabled={updatingAssignment || !editForm.title.trim()}
              >
                {updatingAssignment ? 'Updating...' : 'Update Assignment'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Post Announcement Dialog */}
        <Dialog open={showAnnouncementDialog} onOpenChange={setShowAnnouncementDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Post Announcement</DialogTitle>
              <DialogDescription>
                Create a new announcement for all team members.
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4">
              <div>
                <Label htmlFor="announcementTitle">Title</Label>
                <Input
                  id="announcementTitle"
                  placeholder="e.g., Important Updates"
                  value={announcementForm.title}
                  onChange={(e) => setAnnouncementForm(prev => ({ ...prev, title: e.target.value }))}
                  maxLength={200}
                />
              </div>
              
              <div>
                <Label htmlFor="announcementContent">Message</Label>
                <Textarea
                  id="announcementContent"
                  placeholder="Write your announcement message here..."
                  value={announcementForm.content}
                  onChange={(e) => setAnnouncementForm(prev => ({ ...prev, content: e.target.value }))}
                  rows={6}
                  maxLength={2000}
                />
                <p className="text-sm text-gray-500 mt-1">
                  {announcementForm.content.length}/2000 characters
                </p>
              </div>
            </div>
            
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowAnnouncementDialog(false)}>
                Cancel
              </Button>
              <Button 
                onClick={handlePostAnnouncement} 
                disabled={postingAnnouncement || !announcementForm.title.trim() || !announcementForm.content.trim()}
              >
                {postingAnnouncement ? 'Posting...' : 'Post Announcement'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Assignment Confirmation Dialog */}
        <Dialog open={showDeleteDialog} onOpenChange={(open) => {
          setShowDeleteDialog(open)
          if (!open) {
            setAssignmentToDelete(null)
            setDeleteOptions(null)
          }
        }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {deleteOptions ? 'Assignment Has Submissions' : 'Delete Assignment'}
              </DialogTitle>
              <DialogDescription>
                {deleteOptions 
                  ? `This assignment has ${deleteOptions.submissionCount} submission${deleteOptions.submissionCount !== 1 ? 's' : ''}. Choose how to proceed:`
                  : 'Are you sure you want to delete this assignment? This action cannot be undone.'
                }
              </DialogDescription>
            </DialogHeader>
            
            {deleteOptions ? (
              <div className="space-y-4">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <div className="flex items-start">
                    <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5 mr-3 flex-shrink-0" />
                    <div className="text-sm text-blue-800">
                      <p className="font-medium mb-2">Choose an action:</p>
                      <div className="space-y-3">
                        <div className="flex items-start gap-3">
                          <div className="w-2 h-2 bg-green-500 rounded-full mt-2"></div>
                          <div>
                            <p className="font-medium text-green-700">Archive Assignment (Recommended)</p>
                            <p className="text-xs text-green-600">Assignment will be hidden but data preserved</p>
                          </div>
                        </div>
                        <div className="flex items-start gap-3">
                          <div className="w-2 h-2 bg-red-500 rounded-full mt-2"></div>
                          <div>
                            <p className="font-medium text-red-700">Force Delete</p>
                            <p className="text-xs text-red-600">Permanently removes ALL data including submissions</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <div className="flex items-start">
                  <AlertCircle className="w-5 h-5 text-yellow-600 mt-0.5 mr-3 flex-shrink-0" />
                  <div className="text-sm text-yellow-800">
                    <p className="font-medium mb-1">Important:</p>
                    <ul className="list-disc list-inside space-y-1">
                      <li>This will permanently delete the assignment</li>
                      <li>All assignment data will be lost</li>
                      <li>Students will no longer be able to access it</li>
                    </ul>
                  </div>
                </div>
              </div>
            )}
            
            <DialogFooter className={deleteOptions ? 'flex-col gap-2 sm:flex-row' : ''}>
              <Button 
                variant="outline" 
                onClick={() => {
                  setShowDeleteDialog(false)
                  setAssignmentToDelete(null)
                  setDeleteOptions(null)
                }}
                disabled={deleting}
                className={deleteOptions ? 'w-full sm:w-auto' : ''}
              >
                Cancel
              </Button>
              
              {deleteOptions ? (
                <>
                  <Button 
                    variant="default"
                    onClick={() => assignmentToDelete && deleteAssignment(assignmentToDelete, 'archive')}
                    disabled={deleting}
                    className="w-full sm:w-auto bg-green-600 hover:bg-green-700"
                  >
                    {deleting ? 'Archiving...' : 'Archive Assignment'}
                  </Button>
                  <Button 
                    variant="destructive"
                    onClick={() => assignmentToDelete && deleteAssignment(assignmentToDelete, 'force')}
                    disabled={deleting}
                    className="w-full sm:w-auto"
                  >
                    {deleting ? 'Force Deleting...' : 'Force Delete'}
                  </Button>
                </>
              ) : (
                <Button 
                  variant="destructive"
                  onClick={() => assignmentToDelete && deleteAssignment(assignmentToDelete)}
                  disabled={deleting}
                >
                  {deleting ? 'Deleting...' : 'Delete Assignment'}
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}