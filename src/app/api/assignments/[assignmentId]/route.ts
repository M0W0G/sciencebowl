import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { TeamMemberRole, AssignmentStatus } from '@prisma/client'

// Check team permissions for assignment
async function checkAssignmentPermission(
  assignmentId: string,
  userId: string,
  requiredRoles: TeamMemberRole[]
): Promise<{ hasPermission: boolean; userRole?: TeamMemberRole; assignment?: any }> {
  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    include: {
      team: {
        include: {
          members: {
            where: { userId },
            select: { role: true }
          }
        }
      }
    }
  })

  if (!assignment || assignment.team.members.length === 0) {
    return { hasPermission: false }
  }

  const userRole = assignment.team.members[0].role
  return {
    hasPermission: requiredRoles.includes(userRole),
    userRole,
    assignment
  }
}

const updateAssignmentSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200, 'Title too long').optional(),
  description: z.string().max(1000, 'Description too long').optional(),
  dueDate: z.string().optional().nullable(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional()
})

// GET /api/assignments/[assignmentId] - Get assignment details
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ assignmentId: string }> }
) {
  try {
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to view assignments' },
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

    const { assignmentId } = await params

    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
      include: {
        team: { select: { name: true } },
        questions: {
          include: {
            question: {
              select: {
                id: true,
                prompt: true,
                difficulty: true,
                questionType: true,
                category: { select: { name: true } }
              }
            }
          },
          orderBy: { orderIndex: 'asc' }
        },
        assignedMembers: {
          include: {
            user: { select: { name: true, email: true } }
          }
        },
        submissions: {
          include: {
            user: { select: { name: true, email: true } }
          }
        }
      }
    })

    if (!assignment) {
      return NextResponse.json(
        { error: 'Assignment not found', message: 'Assignment not found' },
        { status: 404 }
      )
    }

    // Check if user has access to this assignment
    const { hasPermission } = await checkAssignmentPermission(
      assignmentId,
      user.id,
      [TeamMemberRole.OWNER, TeamMemberRole.TEACHER, TeamMemberRole.ADMIN]
    )

    if (!hasPermission) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'You do not have permission to view this assignment' },
        { status: 403 }
      )
    }

    return NextResponse.json({
      success: true,
      assignment
    })

  } catch (error) {
    console.error('Error fetching assignment:', error)
    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to fetch assignment' },
      { status: 500 }
    )
  }
}

// PUT /api/assignments/[assignmentId] - Update assignment
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ assignmentId: string }> }
) {
  try {
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to update assignments' },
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

    const { assignmentId } = await params

    // Parse and validate request body
    const body = await request.json()
    const validationResult = updateAssignmentSchema.safeParse(body)
    
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: 'Validation failed', 
          message: 'Invalid assignment data',
          details: validationResult.error.issues
        },
        { status: 400 }
      )
    }

    const { title, description, dueDate, status } = validationResult.data

    // Check permissions
    const { hasPermission } = await checkAssignmentPermission(
      assignmentId,
      user.id,
      [TeamMemberRole.OWNER, TeamMemberRole.TEACHER, TeamMemberRole.ADMIN]
    )

    if (!hasPermission) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'You do not have permission to update this assignment' },
        { status: 403 }
      )
    }

    // Update assignment
    const updateData: any = {}
    if (title !== undefined) updateData.title = title
    if (description !== undefined) updateData.description = description
    if (dueDate !== undefined) updateData.dueDate = dueDate ? new Date(dueDate) : null
    if (status !== undefined) updateData.status = status

    const updatedAssignment = await prisma.assignment.update({
      where: { id: assignmentId },
      data: updateData,
      include: {
        team: { select: { name: true } },
        questions: { select: { id: true } },
        assignedMembers: { select: { id: true } }
      }
    })

    return NextResponse.json({
      success: true,
      assignment: updatedAssignment,
      message: 'Assignment updated successfully'
    })

  } catch (error) {
    console.error('Error updating assignment:', error)
    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to update assignment' },
      { status: 500 }
    )
  }
}

// DELETE /api/assignments/[assignmentId] - Delete assignment
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ assignmentId: string }> }
) {
  try {
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to delete assignments' },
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

    const { assignmentId } = await params

    // Check permissions
    const { hasPermission, assignment } = await checkAssignmentPermission(
      assignmentId,
      user.id,
      [TeamMemberRole.OWNER, TeamMemberRole.TEACHER, TeamMemberRole.ADMIN]
    )

    if (!hasPermission || !assignment) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'You do not have permission to delete this assignment' },
        { status: 403 }
      )
    }

    // Get query parameters for deletion options
    const { searchParams } = new URL(request.url)
    const action = searchParams.get('action') // 'delete', 'archive', 'force'
    const forceDelete = searchParams.get('force') === 'true'

    // Check if assignment has submissions
    const submissionCount = await prisma.assignmentSubmission.count({
      where: { assignmentId }
    })

    // If has submissions and no force flag, offer alternatives
    if (submissionCount > 0 && !forceDelete) {
      return NextResponse.json(
        { 
          error: 'Cannot delete', 
          message: 'Cannot delete assignment with existing submissions',
          submissionCount,
          alternatives: {
            archive: 'Archive assignment (recommended)',
            forceDelete: 'Force delete (will remove all submission data permanently)'
          }
        },
        { status: 400 }
      )
    }

    if (action === 'archive' || (submissionCount > 0 && !forceDelete)) {
      // Archive assignment instead of deleting
      const archivedAssignment = await prisma.assignment.update({
        where: { id: assignmentId },
        data: { 
          status: 'ARCHIVED',
          updatedAt: new Date()
        }
      })

      return NextResponse.json({
        success: true,
        message: 'Assignment archived successfully',
        action: 'archived',
        assignment: archivedAssignment
      })
    }

    // Force delete or no submissions - proceed with deletion
    if (forceDelete && submissionCount > 0) {
      // Delete in transaction to handle cascade properly
      await prisma.$transaction(async (tx) => {
        // Delete assignment answers first
        await tx.assignmentAnswer.deleteMany({
          where: {
            submission: {
              assignmentId
            }
          }
        })

        // Delete assignment submissions
        await tx.assignmentSubmission.deleteMany({
          where: { assignmentId }
        })

        // Delete assignment questions
        await tx.assignmentQuestion.deleteMany({
          where: { assignmentId }
        })

        // Delete assignment members
        await tx.assignmentMember.deleteMany({
          where: { assignmentId }
        })

        // Finally delete the assignment
        await tx.assignment.delete({
          where: { id: assignmentId }
        })
      })

      return NextResponse.json({
        success: true,
        message: 'Assignment and all submission data deleted permanently',
        action: 'force_deleted',
        submissionsDeleted: submissionCount
      })
    }

    // Regular delete (no submissions)
    await prisma.assignment.delete({
      where: { id: assignmentId }
    })

    return NextResponse.json({
      success: true,
      message: 'Assignment deleted successfully',
      action: 'deleted'
    })

  } catch (error) {
    console.error('Error deleting assignment:', error)
    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to delete assignment' },
      { status: 500 }
    )
  }
}