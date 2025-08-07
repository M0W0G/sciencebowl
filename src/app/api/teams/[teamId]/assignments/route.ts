import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { TeamMemberRole, AssignmentStatus } from '@prisma/client'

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

const createAssignmentSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200, 'Title too long'),
  description: z.string().max(1000, 'Description too long').optional(),
  dueDate: z.string().datetime().optional(),
  settings: z.object({
    categoryId: z.string().optional(),
    questionTypes: z.array(z.string()).optional(),
    difficulties: z.array(z.string()).optional(),
    questionCount: z.number().min(1).max(100).default(10),
    timeLimit: z.number().min(60).max(7200).optional(), // 1 minute to 2 hours in seconds
    randomizeQuestions: z.boolean().default(true)
  }),
  questionSelectionMode: z.enum(['AUTO', 'MANUAL']).default('AUTO'),
  selectedQuestionIds: z.array(z.string()).optional() // For manual question selection
})

// GET /api/teams/[teamId]/assignments - List team assignments
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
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

    const { teamId } = await params

    // Check if user is team member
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

    const teacherRoles = [TeamMemberRole.OWNER, TeamMemberRole.TEACHER, TeamMemberRole.ADMIN]
    const isTeacher = teacherRoles.some(role => role === userRole)

    // Get assignments based on role
    const assignmentWhere: any = {
      teamId,
      ...(isTeacher 
        ? {} // Teachers see all assignments including drafts
        : { status: AssignmentStatus.PUBLISHED } // Students only see published assignments
      )
    }

    const assignments = await prisma.assignment.findMany({
      where: assignmentWhere,
      include: {
        creator: { select: { name: true, email: true } },
        _count: {
          select: {
            assignedMembers: true,
            submissions: true
          }
        },
        ...(isTeacher ? {} : {
          // For students, include their submission status
          submissions: {
            where: { userId: user.id },
            select: {
              id: true,
              score: true,
              submittedAt: true,
              feedback: true
            }
          }
        })
      },
      orderBy: [
        { dueDate: 'asc' },
        { createdAt: 'desc' }
      ]
    })

    const formattedAssignments = assignments.map(assignment => {
      const baseAssignment = {
        id: assignment.id,
        title: assignment.title,
        description: assignment.description,
        status: assignment.status,
        dueDate: assignment.dueDate,
        createdAt: assignment.createdAt,
        publishedAt: assignment.publishedAt,
        creator: assignment.creator,
        counts: assignment._count
      }

      if (isTeacher) {
        // Teachers get full assignment details
        return {
          ...baseAssignment,
          settings: assignment.settings,
          updatedAt: assignment.updatedAt
        }
      } else {
        // Students get limited view with their submission status
        const submission = (assignment as any).submissions[0]
        return {
          ...baseAssignment,
          userSubmission: submission ? {
            submittedAt: submission.submittedAt,
            score: submission.score,
            feedback: submission.feedback
          } : null,
          isCompleted: !!submission,
          settings: {
            // Only show relevant settings to students
            questionCount: (assignment.settings as any).questionCount,
            timeLimit: (assignment.settings as any).timeLimit,
            allowMultipleAttempts: (assignment.settings as any).allowMultipleAttempts
          }
        }
      }
    })

    return NextResponse.json({
      success: true,
      assignments: formattedAssignments,
      userRole,
      message: 'Assignments retrieved successfully'
    })

  } catch (error) {
    console.error('Error fetching assignments:', error)
    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to fetch assignments' },
      { status: 500 }
    )
  }
}

// POST /api/teams/[teamId]/assignments - Create assignment
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to create assignments' },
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

    // Check permissions - only teachers can create assignments
    const { hasPermission } = await checkTeamPermission(
      teamId, 
      user.id, 
      [TeamMemberRole.OWNER, TeamMemberRole.TEACHER, TeamMemberRole.ADMIN]
    )

    if (!hasPermission) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'Only team teachers can create assignments' },
        { status: 403 }
      )
    }

    // Parse and validate request body
    const body = await request.json()
    const validationResult = createAssignmentSchema.safeParse(body)
    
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

    const { 
      title, 
      description, 
      dueDate, 
      settings, 
      questionSelectionMode,
      selectedQuestionIds
    } = validationResult.data

    // Validate category exists if specified
    if (settings.categoryId) {
      const category = await prisma.category.findUnique({
        where: { id: settings.categoryId },
        select: { id: true, name: true }
      })

      if (!category) {
        return NextResponse.json(
          { error: 'Invalid category', message: 'Selected category not found' },
          { status: 400 }
        )
      }
    }

    // Always assign to all students in the team
    const allMembers = await prisma.teamMember.findMany({
      where: { 
        teamId,
        role: TeamMemberRole.STUDENT // Only assign to students
      },
      select: { userId: true }
    })
    const targetMemberIds = allMembers.map(m => m.userId)

    // Select questions for the assignment
    let assignmentQuestions: { questionId: string; orderIndex: number; pointValue: number }[] = []
    
    if (questionSelectionMode === 'MANUAL' && selectedQuestionIds && selectedQuestionIds.length > 0) {
      // Manual question selection - verify questions exist
      const questions = await prisma.question.findMany({
        where: { id: { in: selectedQuestionIds } },
        select: { id: true }
      })
      
      if (questions.length !== selectedQuestionIds.length) {
        return NextResponse.json(
          { error: 'Invalid questions', message: 'Some selected questions were not found' },
          { status: 400 }
        )
      }
      
      assignmentQuestions = selectedQuestionIds.map((questionId, index) => ({
        questionId,
        orderIndex: index + 1,
        pointValue: 10 // Default point value, could be customizable
      }))
      
    } else {
      // Auto question selection based on criteria
      const questionWhere: any = {}
      
      if (settings.categoryId) {
        // Recursive function to get all descendant categories (same as practice system)
        const getAllDescendantIds = async (parentId: string): Promise<string[]> => {
          const children = await prisma.category.findMany({
            where: { parentId },
            select: { id: true }
          });
          
          const childIds = children.map(child => child.id);
          const descendantIds = await Promise.all(
            childIds.map(childId => getAllDescendantIds(childId))
          );
          
          return [...childIds, ...descendantIds.flat()];
        };

        // Get all descendant category IDs
        const descendantIds = await getAllDescendantIds(settings.categoryId);
        
        // Include the parent category and all its subcategories
        let categoryIds: string[] = [settings.categoryId];
        if (descendantIds.length > 0) {
          categoryIds = [settings.categoryId, ...descendantIds];
        }
        
        questionWhere.categoryId = { in: categoryIds }
      }
      
      if (settings.questionTypes && settings.questionTypes.length > 0) {
        questionWhere.questionType = { in: settings.questionTypes }
      }
      
      if (settings.difficulties && settings.difficulties.length > 0) {
        questionWhere.difficulty = { in: settings.difficulties }
      }
      
      // Get questions matching criteria
      const availableQuestions = await prisma.question.findMany({
        where: questionWhere,
        select: { id: true },
        orderBy: settings.randomizeQuestions ? { id: 'asc' } : { createdAt: 'desc' }
      })
      
      if (availableQuestions.length === 0) {
        return NextResponse.json(
          { error: 'No questions found', message: 'No questions match the specified criteria' },
          { status: 400 }
        )
      }
      
      // Select questions (randomize if needed)
      let selectedQuestions = availableQuestions
      if (settings.randomizeQuestions) {
        selectedQuestions = availableQuestions
          .sort(() => Math.random() - 0.5)
          .slice(0, Math.min(settings.questionCount, availableQuestions.length))
      } else {
        selectedQuestions = availableQuestions.slice(0, Math.min(settings.questionCount, availableQuestions.length))
      }
      
      assignmentQuestions = selectedQuestions.map((question, index) => ({
        questionId: question.id,
        orderIndex: index + 1,
        pointValue: 10
      }))
    }
    
    if (assignmentQuestions.length === 0) {
      return NextResponse.json(
        { error: 'No questions selected', message: 'Assignment must have at least one question' },
        { status: 400 }
      )
    }

    // Create assignment and assigned members in transaction
    const assignment = await prisma.$transaction(async (tx) => {
      const newAssignment = await tx.assignment.create({
        data: {
          teamId,
          title,
          description,
          dueDate: dueDate ? new Date(dueDate) : null,
          settings,
          createdBy: user.id,
          status: AssignmentStatus.PUBLISHED, // Always publish immediately
          publishedAt: new Date()
        }
      })

      // Create assignment member records
      if (targetMemberIds.length > 0) {
        await tx.assignmentMember.createMany({
          data: targetMemberIds.map(userId => ({
            assignmentId: newAssignment.id,
            userId
          }))
        })
      }

      // Create assignment questions
      await tx.assignmentQuestion.createMany({
        data: assignmentQuestions.map(aq => ({
          assignmentId: newAssignment.id,
          questionId: aq.questionId,
          orderIndex: aq.orderIndex,
          pointValue: aq.pointValue
        }))
      })

      return newAssignment
    })

    return NextResponse.json({
      success: true,
      assignment: {
        id: assignment.id,
        title: assignment.title,
        description: assignment.description,
        status: assignment.status,
        dueDate: assignment.dueDate,
        settings: assignment.settings,
        createdAt: assignment.createdAt,
        publishedAt: assignment.publishedAt,
        assignedMemberCount: targetMemberIds.length,
        questionCount: assignmentQuestions.length
      },
      message: `Assignment created and published successfully with ${assignmentQuestions.length} questions`
    })

  } catch (error) {
    console.error('Error creating assignment:', error)
    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to create assignment' },
      { status: 500 }
    )
  }
}