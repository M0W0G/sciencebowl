'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useUser } from '@auth0/nextjs-auth0/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AuthGuard } from '@/components/auth-guard'
import { 
  Users, 
  Plus, 
  GraduationCap, 
  BookOpen, 
  Trophy,
  Calendar,
  UserPlus,
  Settings,
  ChevronRight,
  Copy,
  CheckCircle,
  Send
} from 'lucide-react'

interface Team {
  id: string
  name: string
  description?: string
  teamType: 'CLASSROOM' | 'STUDY_GROUP' | 'COMPETITION'
  inviteCode?: string
  memberCount: number
  assignmentCount: number
  userRole: 'OWNER' | 'TEACHER' | 'ADMIN' | 'STUDENT'
  joinedAt: string
  creator: {
    name: string
    email: string
  }
}

const teamTypeConfig = {
  CLASSROOM: {
    icon: GraduationCap,
    label: 'Classroom',
    color: 'bg-blue-100 text-blue-800',
    description: 'For teachers and students'
  },
  STUDY_GROUP: {
    icon: BookOpen,
    label: 'Study Group',
    color: 'bg-green-100 text-green-800',
    description: 'Collaborative study sessions'
  },
  COMPETITION: {
    icon: Trophy,
    label: 'Competition',
    color: 'bg-purple-100 text-purple-800',
    description: 'Competitive practice'
  }
}

const roleConfig = {
  OWNER: { label: 'Owner', color: 'bg-red-100 text-red-800' },
  TEACHER: { label: 'Teacher', color: 'bg-blue-100 text-blue-800' },
  ADMIN: { label: 'Admin', color: 'bg-orange-100 text-orange-800' },
  STUDENT: { label: 'Student', color: 'bg-gray-100 text-gray-800' }
}

export default function TeamsPage() {
  const router = useRouter()
  const { user, isLoading: userLoading } = useUser()
  const [teams, setTeams] = useState<Team[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [showJoinDialog, setShowJoinDialog] = useState(false)
  const [creating, setCreating] = useState(false)
  const [joining, setJoining] = useState(false)
  const [copiedCode, setCopiedCode] = useState<string | null>(null)
  const [pendingInvitations, setPendingInvitations] = useState<any[]>([])
  const [invitationsLoading, setInvitationsLoading] = useState(false)

  // Create team form
  const [createForm, setCreateForm] = useState({
    name: '',
    description: '',
    teamType: 'CLASSROOM' as const,
    isPublic: false
  })

  // Join team form
  const [joinForm, setJoinForm] = useState({
    inviteCode: ''
  })

  useEffect(() => {
    // Only fetch data if user is authenticated
    if (user && !userLoading) {
      fetchTeams()
      fetchPendingInvitations()
    } else if (!userLoading && !user) {
      // User is not authenticated, don't fetch data
      setLoading(false)
    }
  }, [user, userLoading])

  const fetchTeams = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/teams')
      
      if (response.ok) {
        const data = await response.json()
        setTeams(data.teams || [])
      } else {
        console.error('Failed to fetch teams')
      }
    } catch (error) {
      console.error('Error fetching teams:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleCreateTeam = async () => {
    try {
      setCreating(true)
      const response = await fetch('/api/teams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createForm)
      })

      if (response.ok) {
        const data = await response.json()
        setShowCreateDialog(false)
        setCreateForm({ name: '', description: '', teamType: 'CLASSROOM', isPublic: false })
        fetchTeams() // Refresh teams list
      } else {
        const error = await response.json()
        alert(error.message || 'Failed to create team')
      }
    } catch (error) {
      console.error('Error creating team:', error)
      alert('Failed to create team')
    } finally {
      setCreating(false)
    }
  }

  const handleJoinTeam = async () => {
    try {
      setJoining(true)
      const response = await fetch('/api/teams/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inviteCode: joinForm.inviteCode.toUpperCase() })
      })

      if (response.ok) {
        const data = await response.json()
        setShowJoinDialog(false)
        setJoinForm({ inviteCode: '' })
        fetchTeams() // Refresh teams list
        alert(`Successfully joined ${data.team.name}!`)
      } else {
        const error = await response.json()
        alert(error.message || 'Failed to join team')
      }
    } catch (error) {
      console.error('Error joining team:', error)
      alert('Failed to join team')
    } finally {
      setJoining(false)
    }
  }

  const fetchPendingInvitations = async () => {
    try {
      setInvitationsLoading(true)
      const response = await fetch('/api/user/invitations')
      
      if (response.ok) {
        const data = await response.json()
        setPendingInvitations(data.invitations || [])
      } else {
        console.error('Failed to fetch invitations')
      }
    } catch (error) {
      console.error('Error fetching invitations:', error)
    } finally {
      setInvitationsLoading(false)
    }
  }

  const handleAcceptInvitation = async (token: string, teamName: string) => {
    try {
      const response = await fetch('/api/teams/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token })
      })

      if (response.ok) {
        const data = await response.json()
        alert(`Successfully joined ${teamName}!`)
        fetchTeams() // Refresh teams list
        fetchPendingInvitations() // Refresh invitations
      } else {
        const error = await response.json()
        alert(error.message || 'Failed to join team')
      }
    } catch (error) {
      console.error('Error accepting invitation:', error)
      alert('Failed to join team')
    }
  }

  const handleDeclineInvitation = async (token: string, teamName: string) => {
    try {
      const response = await fetch(`/api/teams/invitation/${token}/decline`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      })

      if (response.ok) {
        alert(`Invitation to ${teamName} declined`)
        fetchPendingInvitations() // Refresh invitations
      } else {
        const error = await response.json()
        alert(error.message || 'Failed to decline invitation')
      }
    } catch (error) {
      console.error('Error declining invitation:', error)
      alert('Failed to decline invitation')
    }
  }

  const copyInviteCode = async (code: string) => {
    await navigator.clipboard.writeText(code)
    setCopiedCode(code)
    setTimeout(() => setCopiedCode(null), 2000)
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

  return (
    <AuthGuard feature="teams">
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">My Teams</h1>
            <p className="text-gray-600 mt-2">Manage your classrooms and study groups</p>
          </div>
          
          <div className="flex gap-3">
            <Button
              onClick={() => setShowJoinDialog(true)}
              variant="outline"
              className="flex items-center gap-2"
            >
              <UserPlus className="w-4 h-4" />
              Join Team
            </Button>
            <Button
              onClick={() => setShowCreateDialog(true)}
              className="flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Create Team
            </Button>
          </div>
        </div>

        {/* Pending Invitations */}
        {pendingInvitations.length > 0 && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Send className="w-5 h-5" />
                Pending Invitations ({pendingInvitations.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {pendingInvitations.map((invitation) => (
                  <div key={invitation.id} className="flex items-center justify-between p-4 border rounded-lg bg-blue-50 border-blue-200">
                    <div className="flex-1">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-blue-100 rounded-lg">
                          <Users className="w-5 h-5 text-blue-600" />
                        </div>
                        <div>
                          <h4 className="font-semibold">{invitation.team.name}</h4>
                          <p className="text-sm text-gray-600">
                            Invited by {invitation.inviter.name} as {invitation.role}
                          </p>
                          <div className="flex items-center gap-4 text-xs text-gray-500 mt-1">
                            <span>{invitation.team.memberCount} members</span>
                            <span>Expires {new Date(invitation.expiresAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          if (confirm('Are you sure you want to decline this invitation?')) {
                            handleDeclineInvitation(invitation.token, invitation.team.name)
                          }
                        }}
                      >
                        Decline
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => handleAcceptInvitation(invitation.token, invitation.team.name)}
                      >
                        Accept
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Teams Grid */}
        {teams.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <Users className="w-12 h-12 text-gray-400 mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No teams yet</h3>
              <p className="text-gray-600 mb-6 max-w-md">
                Create your first team or join an existing one using an invite code.
              </p>
              <div className="flex gap-3">
                <Button onClick={() => setShowJoinDialog(true)} variant="outline">
                  Join Team
                </Button>
                <Button onClick={() => setShowCreateDialog(true)}>
                  Create Team
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {teams.map((team) => {
              const TypeIcon = teamTypeConfig[team.teamType].icon
              return (
                <Card key={team.id} className="hover:shadow-md transition-shadow">
                  <CardHeader className="pb-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-blue-100 rounded-lg">
                          <TypeIcon className="w-5 h-5 text-blue-600" />
                        </div>
                        <div>
                          <CardTitle className="text-lg">{team.name}</CardTitle>
                          <div className="flex items-center gap-2 mt-1">
                            <Badge className={teamTypeConfig[team.teamType].color}>
                              {teamTypeConfig[team.teamType].label}
                            </Badge>
                            <Badge className={roleConfig[team.userRole].color}>
                              {roleConfig[team.userRole].label}
                            </Badge>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    {team.description && (
                      <p className="text-sm text-gray-600 mt-2">{team.description}</p>
                    )}
                  </CardHeader>
                  
                  <CardContent className="pt-0">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-600">Members</span>
                        <span className="font-medium">{team.memberCount}</span>
                      </div>
                      
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-600">Assignments</span>
                        <span className="font-medium">{team.assignmentCount}</span>
                      </div>

                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-600">Joined</span>
                        <span className="font-medium">
                          {new Date(team.joinedAt).toLocaleDateString()}
                        </span>
                      </div>

                      {team.inviteCode && (
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-600">Invite Code</span>
                          <div className="flex items-center gap-2">
                            <code className="bg-gray-100 px-2 py-1 rounded text-xs font-mono">
                              {team.inviteCode}
                            </code>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => copyInviteCode(team.inviteCode!)}
                              className="h-6 w-6 p-0"
                            >
                              {copiedCode === team.inviteCode ? (
                                <CheckCircle className="w-3 h-3 text-green-600" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </Button>
                          </div>
                        </div>
                      )}

                      <div className="pt-2">
                        <Button
                          onClick={() => router.push(`/teams/${team.id}`)}
                          className="w-full flex items-center justify-center gap-2"
                          size="sm"
                        >
                          View Team
                          <ChevronRight className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}

        {/* Create Team Dialog */}
        <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Team</DialogTitle>
              <DialogDescription>
                Create a team to manage assignments and track student progress.
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4">
              <div>
                <Label htmlFor="name">Team Name</Label>
                <Input
                  id="name"
                  placeholder="e.g., AP Biology Class"
                  value={createForm.name}
                  onChange={(e) => setCreateForm(prev => ({ ...prev, name: e.target.value }))}
                />
              </div>
              
              <div>
                <Label htmlFor="description">Description (Optional)</Label>
                <Textarea
                  id="description"
                  placeholder="Brief description of the team..."
                  value={createForm.description}
                  onChange={(e) => setCreateForm(prev => ({ ...prev, description: e.target.value }))}
                />
              </div>
              
              <div>
                <Label htmlFor="teamType">Team Type</Label>
                <Select
                  value={createForm.teamType}
                  onValueChange={(value) => setCreateForm(prev => ({ ...prev, teamType: value as any }))}
                  disabled
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {/* Only show CLASSROOM option for now */}
                    <SelectItem value="CLASSROOM">
                      <div className="flex items-center gap-2">
                        <GraduationCap className="w-4 h-4" />
                        <div>
                          <div>Classroom</div>
                          <div className="text-xs text-gray-500">For teachers and students</div>
                        </div>
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreateTeam} disabled={creating || !createForm.name.trim()}>
                {creating ? 'Creating...' : 'Create Team'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Join Team Dialog */}
        <Dialog open={showJoinDialog} onOpenChange={setShowJoinDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Join Team</DialogTitle>
              <DialogDescription>
                Enter the team invite code to join an existing team.
              </DialogDescription>
            </DialogHeader>
            
            <div>
              <Label htmlFor="inviteCode">Invite Code</Label>
              <Input
                id="inviteCode"
                placeholder="e.g., ABC123"
                value={joinForm.inviteCode}
                onChange={(e) => setJoinForm(prev => ({ ...prev, inviteCode: e.target.value }))}
                className="uppercase font-mono"
                maxLength={8}
              />
              <p className="text-sm text-gray-500 mt-1">
                Ask your teacher or team leader for the invite code.
              </p>
            </div>
            
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowJoinDialog(false)}>
                Cancel
              </Button>
              <Button onClick={handleJoinTeam} disabled={joining || !joinForm.inviteCode.trim()}>
                {joining ? 'Joining...' : 'Join Team'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
    </AuthGuard>
  )
}