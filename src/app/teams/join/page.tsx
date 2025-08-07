'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { CheckCircle, AlertCircle, Users, Clock } from 'lucide-react'

interface InvitationDetails {
  id: string
  email: string
  role: 'OWNER' | 'TEACHER' | 'ADMIN' | 'STUDENT'
  team: {
    id: string
    name: string
    description?: string
    teamType: 'CLASSROOM' | 'STUDY_GROUP' | 'COMPETITION'
    memberCount: number
  }
  inviter: {
    name: string
    email: string
  }
  expiresAt: string
  isExpired: boolean
}

const roleConfig = {
  OWNER: { label: 'Owner', color: 'bg-red-100 text-red-800' },
  TEACHER: { label: 'Teacher', color: 'bg-blue-100 text-blue-800' },
  ADMIN: { label: 'Admin', color: 'bg-orange-100 text-orange-800' },
  STUDENT: { label: 'Student', color: 'bg-gray-100 text-gray-800' }
}

function JoinTeamContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams.get('token')

  const [invitation, setInvitation] = useState<InvitationDetails | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [joining, setJoining] = useState(false)
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    if (token) {
      fetchInvitationDetails()
    } else {
      setError('No invitation token provided')
      setLoading(false)
    }
  }, [token])

  const fetchInvitationDetails = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/teams/invitation/${token}`)
      
      if (response.ok) {
        const data = await response.json()
        setInvitation(data.invitation)
      } else if (response.status === 404) {
        setError('Invitation not found or has expired')
      } else if (response.status === 400) {
        setError('Invalid invitation')
      } else {
        setError('Failed to load invitation details')
      }
    } catch (error) {
      console.error('Error fetching invitation:', error)
      setError('Failed to load invitation details')
    } finally {
      setLoading(false)
    }
  }

  const handleAcceptInvitation = async () => {
    try {
      setJoining(true)
      const response = await fetch('/api/teams/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token })
      })

      if (response.ok) {
        const data = await response.json()
        setSuccess(true)
        setTimeout(() => {
          router.push(`/teams/${data.team.id}`)
        }, 2000)
      } else {
        const error = await response.json()
        alert(error.message || 'Failed to join team')
      }
    } catch (error) {
      console.error('Error accepting invitation:', error)
      alert('Failed to join team')
    } finally {
      setJoining(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (success) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <CheckCircle className="w-16 h-16 text-green-500 mb-4" />
            <h3 className="text-2xl font-bold text-gray-900 mb-2">Welcome to the team!</h3>
            <p className="text-gray-600 mb-4">
              You have successfully joined {invitation?.team.name}.
            </p>
            <p className="text-sm text-gray-500">
              Redirecting to team page...
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (error || !invitation) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <AlertCircle className="w-16 h-16 text-red-500 mb-4" />
            <h3 className="text-2xl font-bold text-gray-900 mb-2">Invalid Invitation</h3>
            <p className="text-gray-600 mb-6">{error}</p>
            <Button onClick={() => router.push('/teams')}>
              Go to Teams
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-lg">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Team Invitation</CardTitle>
          <p className="text-gray-600">
            You&apos;ve been invited to join a team
          </p>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {/* Team Details */}
          <div className="bg-gray-50 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-lg">{invitation.team.name}</h3>
              <Badge className="bg-blue-100 text-blue-800">
                {invitation.team.teamType.replace('_', ' ')}
              </Badge>
            </div>
            
            {invitation.team.description && (
              <p className="text-gray-600 text-sm">{invitation.team.description}</p>
            )}
            
            <div className="flex items-center text-sm text-gray-600">
              <Users className="w-4 h-4 mr-1" />
              {invitation.team.memberCount} members
            </div>
          </div>

          {/* Invitation Details */}
          <div className="space-y-3">
            <div>
              <p className="text-sm text-gray-600">Invited by:</p>
              <p className="font-medium">{invitation.inviter.name}</p>
              <p className="text-sm text-gray-500">{invitation.inviter.email}</p>
            </div>
            
            <div>
              <p className="text-sm text-gray-600">Your role will be:</p>
              <Badge className={roleConfig[invitation.role].color}>
                {roleConfig[invitation.role].label}
              </Badge>
            </div>
            
            <div className="flex items-center text-sm text-gray-600">
              <Clock className="w-4 h-4 mr-1" />
              Expires {new Date(invitation.expiresAt).toLocaleDateString()}
            </div>
          </div>

          {/* Warning if expired */}
          {invitation.isExpired && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-center">
              <AlertCircle className="w-5 h-5 text-red-500 mr-2" />
              <p className="text-red-700 text-sm">This invitation has expired</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={() => router.push('/teams')}
              className="flex-1"
            >
              Decline
            </Button>
            <Button
              onClick={handleAcceptInvitation}
              disabled={joining || invitation.isExpired}
              className="flex-1"
            >
              {joining ? 'Joining...' : 'Accept Invitation'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default function JoinTeamPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    }>
      <JoinTeamContent />
    </Suspense>
  )
}