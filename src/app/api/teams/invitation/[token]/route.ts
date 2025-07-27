import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { InvitationStatus } from '@prisma/client'

// GET /api/teams/invitation/[token] - Get invitation details
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params

    if (!token) {
      return NextResponse.json(
        { error: 'Missing token', message: 'Invitation token is required' },
        { status: 400 }
      )
    }

    // Find the invitation
    const invitation = await prisma.teamInvitation.findUnique({
      where: { token },
      include: {
        team: {
          select: {
            id: true,
            name: true,
            description: true,
            teamType: true,
            _count: { select: { members: true } }
          }
        },
        inviter: {
          select: {
            name: true,
            email: true
          }
        }
      }
    })

    if (!invitation) {
      return NextResponse.json(
        { error: 'Not found', message: 'Invitation not found' },
        { status: 404 }
      )
    }

    // Check if invitation is expired
    const isExpired = invitation.expiresAt < new Date()
    
    // Check if invitation is still pending
    if (invitation.status !== InvitationStatus.PENDING) {
      return NextResponse.json(
        { error: 'Invalid invitation', message: 'This invitation has already been used or declined' },
        { status: 400 }
      )
    }

    return NextResponse.json({
      success: true,
      invitation: {
        id: invitation.id,
        email: invitation.email,
        role: invitation.role,
        team: {
          id: invitation.team.id,
          name: invitation.team.name,
          description: invitation.team.description,
          teamType: invitation.team.teamType,
          memberCount: invitation.team._count.members
        },
        inviter: invitation.inviter,
        expiresAt: invitation.expiresAt,
        isExpired
      },
      message: 'Invitation details retrieved successfully'
    })

  } catch (error) {
    console.error('Error fetching invitation details:', error)
    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to fetch invitation details' },
      { status: 500 }
    )
  }
}