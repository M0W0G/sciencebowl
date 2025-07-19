import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { prisma } from '@/lib/prisma'
import { AssignmentStatus } from '@prisma/client'

// POST /api/assignments/[assignmentId]/start - Start an assignment
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ assignmentId: string }> }
) {
  try {
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to start assignments' },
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

    // Get assignment details and verify user can access it
    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
      include: {
        team: { select: { name: true } },
        assignedMembers: {
          where: { userId: user.id },
          select: { id: true }
        },
        questions: {
          include: {
            question: {
              select: {
                id: true,
                categoryId: true,
                prompt: true,
                answer: true,
                explanation: true,
                difficulty: true,
                questionType: true,
                category: { select: { name: true } },
                questionAnswers: true,
                bonusQuestionParts: true
              }
            }
          },
          orderBy: { orderIndex: 'asc' }
        },
        submissions: {
          where: { userId: user.id },
          select: { id: true, submittedAt: true }
        }
      }
    })

    if (!assignment) {
      return NextResponse.json(
        { error: 'Assignment not found', message: 'Assignment not found' },
        { status: 404 }
      )
    }

    // Check if assignment is published
    if (assignment.status !== AssignmentStatus.PUBLISHED) {
      return NextResponse.json(
        { error: 'Assignment not available', message: 'This assignment is not yet published' },
        { status: 400 }
      )
    }

    // Check if user is assigned to this assignment
    if (assignment.assignedMembers.length === 0) {
      return NextResponse.json(
        { error: 'Not assigned', message: 'You are not assigned to this assignment' },
        { status: 403 }
      )
    }

    // Check if assignment is past due date
    if (assignment.dueDate && assignment.dueDate < new Date()) {
      return NextResponse.json(
        { error: 'Assignment expired', message: 'This assignment is past its due date' },
        { status: 400 }
      )
    }

    // Check if user has already submitted (and multiple attempts not allowed)
    const settings = assignment.settings as any
    const hasSubmission = assignment.submissions.length > 0
    
    if (hasSubmission && !settings.allowMultipleAttempts) {
      return NextResponse.json(
        { error: 'Already submitted', message: 'You have already completed this assignment' },
        { status: 400 }
      )
    }

    // Create a practice session for the assignment
    const session_data = await prisma.$transaction(async (tx) => {
      // Create practice session - use first question's category or fallback
      const firstQuestionCategoryId = assignment.questions[0]?.question.categoryId
      if (!firstQuestionCategoryId) {
        throw new Error('Assignment has no questions with valid categories')
      }

      const practiceSession = await tx.practiceSession.create({
        data: {
          userId: user.id,
          categoryId: firstQuestionCategoryId, // Use first question's category (required field)
          sessionType: 'TIMED', // Assignment sessions are timed
          status: 'ACTIVE',
          startedAt: new Date(),
          configuration: {
            assignmentId: assignment.id,
            teamId: assignment.teamId,
            timeLimit: settings.timeLimit,
            questionCount: assignment.questions.length,
            isAssignment: true
          }
        }
      })

      return practiceSession
    })

    // Prepare questions for the session (remove answers and explanations unless configured)
    const questionsForSession = assignment.questions.map(aq => ({
      id: aq.question.id,
      text: aq.question.prompt,
      difficulty: aq.question.difficulty,
      questionType: aq.question.questionType,
      category: aq.question.category,
      orderIndex: aq.orderIndex,
      pointValue: aq.pointValue,
      // Only include answers structure, not actual answers
      hasMultipleAnswers: aq.question.questionAnswers.length > 1,
      hasBonusParts: aq.question.bonusQuestionParts.length > 0,
      bonusPartsCount: aq.question.bonusQuestionParts.length
    }))

    return NextResponse.json({
      success: true,
      session: {
        id: session_data.id,
        startedAt: session_data.startedAt,
        timeLimit: settings.timeLimit,
        assignment: {
          id: assignment.id,
          title: assignment.title,
          description: assignment.description,
          teamName: assignment.team.name,
          questionCount: assignment.questions.length,
          settings: {
            showExplanations: settings.showExplanations,
            allowMultipleAttempts: settings.allowMultipleAttempts,
            timeLimit: settings.timeLimit
          }
        },
        questions: questionsForSession
      },
      message: 'Assignment session started successfully'
    })

  } catch (error) {
    console.error('Error starting assignment:', error)
    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to start assignment' },
      { status: 500 }
    )
  }
}