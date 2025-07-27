import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { prisma } from '@/lib/prisma'
import { InvitationStatus } from '@prisma/client'

// POST /api/teams/invitation/[token]/decline - Decline invitation
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to decline invitations' },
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
        team: { select: { name: true } }
      }
    })

    if (!invitation) {
      return NextResponse.json(
        { error: 'Not found', message: 'Invitation not found' },
        { status: 404 }
      )
    }

    // Check if invitation belongs to the current user
    if (invitation.email !== user.email) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'This invitation does not belong to you' },
        { status: 403 }
      )
    }

    // Check if invitation is still pending
    if (invitation.status !== InvitationStatus.PENDING) {
      return NextResponse.json(
        { error: 'Invalid invitation', message: 'This invitation has already been used or declined' },
        { status: 400 }
      )
    }

    // Update invitation status to declined
    await prisma.teamInvitation.update({
      where: { id: invitation.id },
      data: {
        status: InvitationStatus.DECLINED,
        declinedAt: new Date()
      }
    })

    return NextResponse.json({
      success: true,
      message: `Invitation to ${invitation.team.name} declined successfully`
    })

  } catch (error) {
    console.error('Error declining invitation:', error)
    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to decline invitation' },
      { status: 500 }
    )
  }
}