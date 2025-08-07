import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { TeamMemberRole } from '@prisma/client'

// Check if user has permission to perform action on team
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

const updateTeamSchema = z.object({
  name: z.string().min(1, 'Team name is required').max(100, 'Team name too long').optional(),
  description: z.string().max(500, 'Description too long').optional(),
  isPublic: z.boolean().optional(),
  settings: z.object({
    allowStudentInvites: z.boolean().optional(),
    requireApproval: z.boolean().optional(),
    maxMembers: z.number().min(1).max(500).optional()
  }).optional()
})

// GET /api/teams/[teamId] - Get team details
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to view team details' },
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

    // Check if user is member of team
    const { hasPermission, userRole } = await checkTeamPermission(
      teamId, 
      user.id, 
      [TeamMemberRole.OWNER, TeamMemberRole.TEACHER, TeamMemberRole.ADMIN, TeamMemberRole.STUDENT]
    )

    if (!hasPermission) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'You are not a member of this team' },
        { status: 403 }
      )
    }

    // Get team details with members and assignments
    const team = await prisma.team.findUnique({
      where: { id: teamId },
      include: {
        creator: { select: { name: true, email: true } },
        members: {
          include: {
            user: { select: { name: true, email: true } },
            inviter: { select: { name: true } }
          },
          orderBy: [
            { role: 'asc' }, // OWNER, TEACHER, ADMIN, STUDENT
            { joinedAt: 'asc' }
          ]
        },
        assignments: {
          where: { status: 'PUBLISHED' },
          select: {
            id: true,
            title: true,
            dueDate: true,
            createdAt: true,
            _count: { select: { submissions: true } }
          },
          orderBy: { dueDate: 'asc' }
        },
        announcements: {
          include: {
            author: { select: { name: true } }
          },
          orderBy: { createdAt: 'desc' },
          take: 5
        },
        _count: {
          select: {
            members: true,
            assignments: true,
            announcements: true
          }
        }
      }
    })

    if (!team) {
      return NextResponse.json(
        { error: 'Not found', message: 'Team not found' },
        { status: 404 }
      )
    }

    // Filter sensitive data based on user role
    const teacherRoles = [TeamMemberRole.OWNER, TeamMemberRole.TEACHER, TeamMemberRole.ADMIN]
    const isTeacherOrAbove = teacherRoles.some(role => role === userRole)
    
    const responseData = {
      id: team.id,
      name: team.name,
      description: team.description,
      teamType: team.teamType,
      inviteCode: isTeacherOrAbove ? team.inviteCode : undefined, // Only teachers+ can see invite code
      isPublic: team.isPublic,
      settings: isTeacherOrAbove ? team.settings : undefined, // Only teachers+ can see settings
      createdAt: team.createdAt,
      creator: team.creator,
      userRole,
      members: team.members.map(member => ({
        id: member.id,
        role: member.role,
        joinedAt: member.joinedAt,
        user: member.user,
        inviter: member.inviter
      })),
      assignments: team.assignments,
      announcements: team.announcements,
      counts: team._count
    }

    return NextResponse.json({
      success: true,
      team: responseData,
      message: 'Team details retrieved successfully'
    })

  } catch (error) {
    console.error('Error fetching team details:', error)
    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to fetch team details' },
      { status: 500 }
    )
  }
}

// PUT /api/teams/[teamId] - Update team
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to update team' },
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

    // Check permissions - only owners and teachers can update team
    const { hasPermission } = await checkTeamPermission(
      teamId, 
      user.id, 
      [TeamMemberRole.OWNER, TeamMemberRole.TEACHER]
    )

    if (!hasPermission) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'Only team owners and teachers can update team settings' },
        { status: 403 }
      )
    }

    // Parse and validate request body
    const body = await request.json()
    const validationResult = updateTeamSchema.safeParse(body)
    
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: 'Validation failed', 
          message: 'Invalid team data',
          details: validationResult.error.issues
        },
        { status: 400 }
      )
    }

    const updateData = validationResult.data

    // Update team
    const updatedTeam = await prisma.team.update({
      where: { id: teamId },
      data: updateData,
      select: {
        id: true,
        name: true,
        description: true,
        isPublic: true,
        settings: true,
        updatedAt: true
      }
    })

    return NextResponse.json({
      success: true,
      team: updatedTeam,
      message: 'Team updated successfully'
    })

  } catch (error) {
    console.error('Error updating team:', error)
    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to update team' },
      { status: 500 }
    )
  }
}

// DELETE /api/teams/[teamId] - Delete team
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to delete team' },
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

    // Check permissions - only owners can delete team
    const { hasPermission } = await checkTeamPermission(
      teamId, 
      user.id, 
      [TeamMemberRole.OWNER]
    )

    if (!hasPermission) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'Only team owners can delete teams' },
        { status: 403 }
      )
    }

    // Check if team exists and get member count
    const team = await prisma.team.findUnique({
      where: { id: teamId },
      include: {
        _count: { select: { members: true, assignments: true } }
      }
    })

    if (!team) {
      return NextResponse.json(
        { error: 'Not found', message: 'Team not found' },
        { status: 404 }
      )
    }

    // Safety check - prevent deletion if team has many members or assignments
    if (team._count.members > 10 || team._count.assignments > 0) {
      return NextResponse.json(
        { 
          error: 'Cannot delete', 
          message: 'Cannot delete team with active members or assignments. Remove members and assignments first.' 
        },
        { status: 400 }
      )
    }

    // Delete team (cascade will handle related records)
    await prisma.team.delete({
      where: { id: teamId }
    })

    return NextResponse.json({
      success: true,
      message: 'Team deleted successfully'
    })

  } catch (error) {
    console.error('Error deleting team:', error)
    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to delete team' },
      { status: 500 }
    )
  }
}