import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { TeamMemberRole } from '@prisma/client'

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

const updateMemberSchema = z.object({
  role: z.enum(['STUDENT', 'TEACHER', 'ADMIN'])
})

// PUT /api/teams/[teamId]/members/[memberId] - Update member role
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string; memberId: string }> }
) {
  try {
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to update member roles' },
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

    const { teamId, memberId } = await params

    // Check permissions - only owners, teachers, and admins can update roles
    const { hasPermission, userRole } = await checkTeamPermission(
      teamId, 
      user.id, 
      [TeamMemberRole.OWNER, TeamMemberRole.TEACHER, TeamMemberRole.ADMIN]
    )

    if (!hasPermission) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'Only team owners, teachers, and admins can update member roles' },
        { status: 403 }
      )
    }

    // Parse and validate request body
    const body = await request.json()
    const validationResult = updateMemberSchema.safeParse(body)
    
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: 'Validation failed', 
          message: 'Invalid role data',
          details: validationResult.error.issues
        },
        { status: 400 }
      )
    }

    const { role } = validationResult.data

    // Get the target member
    const targetMember = await prisma.teamMember.findUnique({
      where: { id: memberId },
      select: { 
        id: true, 
        userId: true, 
        teamId: true, 
        role: true,
        user: {
          select: { name: true, email: true }
        }
      }
    })

    if (!targetMember || targetMember.teamId !== teamId) {
      return NextResponse.json(
        { error: 'Member not found', message: 'Team member not found' },
        { status: 404 }
      )
    }

    // Prevent changing the owner's role
    if (targetMember.role === TeamMemberRole.OWNER) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'Cannot change the role of the team owner' },
        { status: 403 }
      )
    }

    // Prevent demoting yourself if you're the only admin/teacher
    if (targetMember.userId === user.id) {
      const otherAdmins = await prisma.teamMember.count({
        where: {
          teamId,
          userId: { not: user.id },
          role: { in: [TeamMemberRole.OWNER, TeamMemberRole.TEACHER, TeamMemberRole.ADMIN] }
        }
      })

      if (otherAdmins === 0 && role === TeamMemberRole.STUDENT) {
        return NextResponse.json(
          { error: 'Forbidden', message: 'Cannot demote yourself when you are the only admin/teacher' },
          { status: 403 }
        )
      }
    }

    // Update the member's role
    const updatedMember = await prisma.teamMember.update({
      where: { id: memberId },
      data: { role: role as TeamMemberRole },
      select: {
        id: true,
        role: true,
        joinedAt: true,
        user: {
          select: { name: true, email: true }
        }
      }
    })

    return NextResponse.json({
      success: true,
      member: updatedMember,
      message: `${updatedMember.user.name}'s role updated to ${role}`
    })

  } catch (error) {
    console.error('Error updating member role:', error)
    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to update member role' },
      { status: 500 }
    )
  }
}

// DELETE /api/teams/[teamId]/members/[memberId] - Remove member from team
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string; memberId: string }> }
) {
  try {
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to remove members' },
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

    const { teamId, memberId } = await params

    // Check permissions - only owners, teachers, and admins can remove members
    const { hasPermission } = await checkTeamPermission(
      teamId, 
      user.id, 
      [TeamMemberRole.OWNER, TeamMemberRole.TEACHER, TeamMemberRole.ADMIN]
    )

    if (!hasPermission) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'Only team owners, teachers, and admins can remove members' },
        { status: 403 }
      )
    }

    // Get the target member
    const targetMember = await prisma.teamMember.findUnique({
      where: { id: memberId },
      select: { 
        id: true, 
        userId: true, 
        teamId: true, 
        role: true,
        user: {
          select: { name: true, email: true }
        }
      }
    })

    if (!targetMember || targetMember.teamId !== teamId) {
      return NextResponse.json(
        { error: 'Member not found', message: 'Team member not found' },
        { status: 404 }
      )
    }

    // Prevent removing the owner
    if (targetMember.role === TeamMemberRole.OWNER) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'Cannot remove the team owner' },
        { status: 403 }
      )
    }

    // Prevent removing yourself if you're the only admin/teacher
    if (targetMember.userId === user.id) {
      const otherAdmins = await prisma.teamMember.count({
        where: {
          teamId,
          userId: { not: user.id },
          role: { in: [TeamMemberRole.OWNER, TeamMemberRole.TEACHER, TeamMemberRole.ADMIN] }
        }
      })

      if (otherAdmins === 0) {
        return NextResponse.json(
          { error: 'Forbidden', message: 'Cannot remove yourself when you are the only admin/teacher' },
          { status: 403 }
        )
      }
    }

    // Remove the member
    await prisma.teamMember.delete({
      where: { id: memberId }
    })

    // Also remove any assignment memberships
    await prisma.assignmentMember.deleteMany({
      where: {
        userId: targetMember.userId,
        assignment: {
          teamId
        }
      }
    })

    return NextResponse.json({
      success: true,
      message: `${targetMember.user.name} has been removed from the team`
    })

  } catch (error) {
    console.error('Error removing member:', error)
    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to remove member' },
      { status: 500 }
    )
  }
}