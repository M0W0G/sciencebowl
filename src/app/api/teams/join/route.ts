import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { TeamMemberRole, InvitationStatus } from '@prisma/client'

const joinByCodeSchema = z.object({
  inviteCode: z.string().min(6, 'Invalid invite code').max(8, 'Invalid invite code')
})

const joinByTokenSchema = z.object({
  token: z.string().min(32, 'Invalid invitation token')
})

// POST /api/teams/join - Join team by invite code or token
export async function POST(request: NextRequest) {
  try {
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to join teams' },
        { status: 401 }
      )
    }

    const user = await prisma.user.findUnique({
      where: { auth0Sub: session.user.sub },
      select: { id: true, email: true }
    })

    if (!user) {
      return NextResponse.json(
        { error: 'User not found', message: 'User account not found' },
        { status: 404 }
      )
    }

    const body = await request.json()
    
    // Determine join method - by invite code or invitation token
    const isTokenJoin = 'token' in body
    const validationResult = isTokenJoin 
      ? joinByTokenSchema.safeParse(body)
      : joinByCodeSchema.safeParse(body)
    
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: 'Validation failed', 
          message: 'Invalid join data',
          details: validationResult.error.issues
        },
        { status: 400 }
      )
    }

    const data = validationResult.data

    let team: any
    let assignedRole: TeamMemberRole = TeamMemberRole.STUDENT
    let invitationId: string | undefined

    if (isTokenJoin) {
      // Join by invitation token
      const { token } = data as any

      const invitation = await prisma.teamInvitation.findUnique({
        where: { token },
        include: {
          team: {
            include: {
              _count: { select: { members: true } }
            }
          }
        }
      })

      if (!invitation) {
        return NextResponse.json(
          { error: 'Invalid invitation', message: 'Invitation not found or expired' },
          { status: 404 }
        )
      }

      if (invitation.status !== InvitationStatus.PENDING) {
        return NextResponse.json(
          { error: 'Invalid invitation', message: 'Invitation has already been used or declined' },
          { status: 400 }
        )
      }

      if (invitation.expiresAt < new Date()) {
        // Mark invitation as expired
        await prisma.teamInvitation.update({
          where: { id: invitation.id },
          data: { status: InvitationStatus.EXPIRED }
        })

        return NextResponse.json(
          { error: 'Invitation expired', message: 'This invitation has expired' },
          { status: 400 }
        )
      }

      if (invitation.email !== user.email) {
        return NextResponse.json(
          { error: 'Invalid invitation', message: 'This invitation was sent to a different email address' },
          { status: 403 }
        )
      }

      team = invitation.team
      assignedRole = invitation.role
      invitationId = invitation.id

    } else {
      // Join by invite code
      const { inviteCode } = data as any

      team = await prisma.team.findUnique({
        where: { inviteCode },
        include: {
          _count: { select: { members: true } }
        }
      })

      if (!team) {
        return NextResponse.json(
          { error: 'Invalid code', message: 'Team not found with this invite code' },
          { status: 404 }
        )
      }

      // Check if team is public or requires approval
      const settings = team.settings as any
      if (!team.isPublic && settings?.requireApproval) {
        return NextResponse.json(
          { error: 'Approval required', message: 'This team requires approval to join. Please ask for an invitation.' },
          { status: 403 }
        )
      }

      assignedRole = TeamMemberRole.STUDENT // Default role for code joins
    }

    // Check if user is already a member
    const existingMember = await prisma.teamMember.findUnique({
      where: { teamId_userId: { teamId: team.id, userId: user.id } },
      select: { id: true, role: true }
    })

    if (existingMember) {
      return NextResponse.json(
        { error: 'Already member', message: 'You are already a member of this team' },
        { status: 400 }
      )
    }

    // Check team member limit
    const settings = team.settings as any
    const maxMembers = settings?.maxMembers || 100
    if (team._count.members >= maxMembers) {
      return NextResponse.json(
        { error: 'Team full', message: `Team has reached maximum capacity of ${maxMembers} members` },
        { status: 400 }
      )
    }

    // Join team and update invitation status if applicable
    const result = await prisma.$transaction(async (tx) => {
      // Add user to team
      const membership = await tx.teamMember.create({
        data: {
          teamId: team.id,
          userId: user.id,
          role: assignedRole,
          invitedBy: invitationId ? undefined : null // Track if they used an invite code vs invitation
        }
      })

      // Update invitation status if this was a token join
      if (invitationId) {
        await tx.teamInvitation.update({
          where: { id: invitationId },
          data: {
            status: InvitationStatus.ACCEPTED,
            acceptedAt: new Date()
          }
        })
      }

      return membership
    })

    // Get updated team info
    const teamInfo = await prisma.team.findUnique({
      where: { id: team.id },
      select: {
        id: true,
        name: true,
        description: true,
        teamType: true,
        _count: { select: { members: true } }
      }
    })

    return NextResponse.json({
      success: true,
      team: teamInfo,
      membership: {
        role: assignedRole,
        joinedAt: result.joinedAt
      },
      message: `Successfully joined ${teamInfo?.name}`
    })

  } catch (error) {
    console.error('Error joining team:', error)
    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to join team' },
      { status: 500 }
    )
  }
}