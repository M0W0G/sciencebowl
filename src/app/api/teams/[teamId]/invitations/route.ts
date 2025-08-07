import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { TeamMemberRole, InvitationStatus } from '@prisma/client'
import crypto from 'crypto'

// Generate secure invitation token
function generateInvitationToken(): string {
  return crypto.randomBytes(32).toString('hex')
}

// Check team permissions
async function checkTeamPermission(
  teamId: string, 
  userId: string, 
  requiredRoles: TeamMemberRole[]
): Promise<{ hasPermission: boolean; userRole?: TeamMemberRole }> {
  const membership = await prisma.teamMember.findUnique({
    where: { teamId_userId: { teamId, userId } },
    select: { role: true }
  })

  if (!membership) {
    return { hasPermission: false }
  }

  return {
    hasPermission: requiredRoles.some(role => role === membership.role),
    userRole: membership.role
  }
}

const inviteSchema = z.object({
  email: z.string().email('Invalid email address'),
  role: z.enum(['TEACHER', 'ADMIN', 'STUDENT']).default('STUDENT'),
  message: z.string().max(500, 'Message too long').optional()
})

const bulkInviteSchema = z.object({
  emails: z.array(z.string().email()).min(1, 'At least one email required').max(50, 'Too many emails'),
  role: z.enum(['TEACHER', 'ADMIN', 'STUDENT']).default('STUDENT'),
  message: z.string().max(500, 'Message too long').optional()
})

// GET /api/teams/[teamId]/invitations - List team invitations
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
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
      select: { id: true }
    })

    if (!user) {
      return NextResponse.json(
        { error: 'User not found', message: 'User account not found' },
        { status: 404 }
      )
    }

    const { teamId } = await params

    // Check permissions - teachers and above can view invitations
    const { hasPermission } = await checkTeamPermission(
      teamId, 
      user.id, 
      [TeamMemberRole.OWNER, TeamMemberRole.TEACHER, TeamMemberRole.ADMIN]
    )

    if (!hasPermission) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'Only team administrators can view invitations' },
        { status: 403 }
      )
    }

    // Get team invitations
    const invitations = await prisma.teamInvitation.findMany({
      where: { teamId },
      include: {
        inviter: { select: { name: true, email: true } }
      },
      orderBy: { createdAt: 'desc' }
    })

    return NextResponse.json({
      success: true,
      invitations: invitations.map(inv => ({
        id: inv.id,
        email: inv.email,
        role: inv.role,
        status: inv.status,
        expiresAt: inv.expiresAt,
        createdAt: inv.createdAt,
        acceptedAt: inv.acceptedAt,
        inviter: inv.inviter
      })),
      message: 'Invitations retrieved successfully'
    })

  } catch (error) {
    console.error('Error fetching invitations:', error)
    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to fetch invitations' },
      { status: 500 }
    )
  }
}

// POST /api/teams/[teamId]/invitations - Send invitation
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to send invitations' },
        { status: 401 }
      )
    }

    const user = await prisma.user.findUnique({
      where: { auth0Sub: session.user.sub },
      select: { id: true }
    })

    if (!user) {
      return NextResponse.json(
        { error: 'User not found', message: 'User account not found' },
        { status: 404 }
      )
    }

    const { teamId } = await params

    // Check permissions - teachers and above can send invitations
    const { hasPermission } = await checkTeamPermission(
      teamId, 
      user.id, 
      [TeamMemberRole.OWNER, TeamMemberRole.TEACHER, TeamMemberRole.ADMIN]
    )

    if (!hasPermission) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'Only team administrators can send invitations' },
        { status: 403 }
      )
    }

    // Parse request body
    const body = await request.json()
    
    // Check if this is a bulk invitation
    const isBulk = Array.isArray(body.emails)
    const validationResult = isBulk 
      ? bulkInviteSchema.safeParse(body)
      : inviteSchema.safeParse(body)
    
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: 'Validation failed', 
          message: 'Invalid invitation data',
          details: validationResult.error.issues
        },
        { status: 400 }
      )
    }

    const data = validationResult.data
    const emails = isBulk ? (data as any).emails : [(data as any).email]
    const role = data.role as TeamMemberRole
    const message = data.message

    // Get team details
    const team = await prisma.team.findUnique({
      where: { id: teamId },
      select: { 
        name: true, 
        _count: { select: { members: true } },
        settings: true
      }
    })

    if (!team) {
      return NextResponse.json(
        { error: 'Not found', message: 'Team not found' },
        { status: 404 }
      )
    }

    // Check team member limit
    const maxMembers = (team.settings as any)?.maxMembers || 100
    if (team._count.members + emails.length > maxMembers) {
      return NextResponse.json(
        { error: 'Team full', message: `Team has reached maximum capacity of ${maxMembers} members` },
        { status: 400 }
      )
    }

    const results = []
    const failures = []

    for (const email of emails) {
      try {
        // Check if user is already a member
        const existingUser = await prisma.user.findUnique({
          where: { email },
          select: { id: true }
        })

        if (existingUser) {
          const existingMember = await prisma.teamMember.findUnique({
            where: { teamId_userId: { teamId, userId: existingUser.id } },
            select: { id: true }
          })

          if (existingMember) {
            failures.push({ email, reason: 'Already a team member' })
            continue
          }
        }

        // Check for existing pending invitation
        const existingInvitation = await prisma.teamInvitation.findFirst({
          where: {
            teamId,
            email,
            status: InvitationStatus.PENDING,
            expiresAt: { gt: new Date() }
          }
        })

        if (existingInvitation) {
          failures.push({ email, reason: 'Invitation already sent' })
          continue
        }

        // Generate secure token and expiration (7 days)
        const token = generateInvitationToken()
        const expiresAt = new Date()
        expiresAt.setDate(expiresAt.getDate() + 7)

        // Create invitation
        const invitation = await prisma.teamInvitation.create({
          data: {
            teamId,
            email,
            role,
            token,
            expiresAt,
            createdBy: user.id,
            status: InvitationStatus.PENDING
          }
        })

        // Email notifications will be implemented in future version
        // For now, invitations are handled through direct links

        results.push({
          email,
          invitationId: invitation.id,
          token: invitation.token, // Include token for now (remove in production)
          expiresAt: invitation.expiresAt
        })

      } catch (error) {
        console.error(`Error inviting ${email}:`, error)
        failures.push({ email, reason: 'Failed to send invitation' })
      }
    }

    return NextResponse.json({
      success: results.length > 0,
      invitations: results,
      failures: failures.length > 0 ? failures : undefined,
      message: `${results.length} invitation(s) sent successfully${failures.length > 0 ? `, ${failures.length} failed` : ''}`
    })

  } catch (error) {
    console.error('Error sending invitations:', error)
    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to send invitations' },
      { status: 500 }
    )
  }
}