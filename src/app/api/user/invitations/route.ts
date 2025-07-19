import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { prisma } from '@/lib/prisma'
import { InvitationStatus } from '@prisma/client'

// GET /api/user/invitations - Get current user's pending invitations
export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to view invitations' },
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

    // Get pending invitations for this user's email
    const invitations = await prisma.teamInvitation.findMany({
      where: {
        email: user.email,
        status: InvitationStatus.PENDING,
        expiresAt: { gt: new Date() } // Only non-expired invitations
      },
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
      },
      orderBy: { createdAt: 'desc' }
    })

    const formattedInvitations = invitations.map(invitation => ({
      id: invitation.id,
      token: invitation.token,
      role: invitation.role,
      message: invitation.message,
      createdAt: invitation.createdAt,
      expiresAt: invitation.expiresAt,
      team: {
        id: invitation.team.id,
        name: invitation.team.name,
        description: invitation.team.description,
        teamType: invitation.team.teamType,
        memberCount: invitation.team._count.members
      },
      inviter: invitation.inviter
    }))

    return NextResponse.json({
      success: true,
      invitations: formattedInvitations,
      count: formattedInvitations.length,
      message: 'Invitations retrieved successfully'
    })

  } catch (error) {
    console.error('Error fetching user invitations:', error)
    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to fetch invitations' },
      { status: 500 }
    )
  }
}