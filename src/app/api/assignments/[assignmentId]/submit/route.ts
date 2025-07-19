import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { AssignmentStatus } from '@prisma/client'

const submitAssignmentSchema = z.object({
  sessionId: z.string(),
  answers: z.record(z.string(), z.string()), // questionId -> answer
  timeSpent: z.number().min(0)
})

// POST /api/assignments/[assignmentId]/submit - Submit assignment answers
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ assignmentId: string }> }
) {
  try {
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to submit assignments' },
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
    const validationResult = submitAssignmentSchema.safeParse(body)
    
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: 'Validation failed', 
          message: 'Invalid submission data',
          details: validationResult.error.issues
        },
        { status: 400 }
      )
    }

    const { sessionId, answers, timeSpent } = validationResult.data

    // Get assignment with questions and verify user access
    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
      include: {
        questions: {
          include: {
            question: {
              select: {
                id: true,
                answer: true,
                questionAnswers: { select: { answer: true } },
                bonusQuestionParts: { select: { answer: true, pointValue: true } }
              }
            }
          },
          orderBy: { orderIndex: 'asc' }
        },
        assignedMembers: {
          where: { userId: user.id },
          select: { id: true }
        },
        submissions: {
          where: { userId: user.id },
          select: { id: true }
        }
      }
    })

    if (!assignment) {
      return NextResponse.json(
        { error: 'Assignment not found', message: 'Assignment not found' },
        { status: 404 }
      )
    }

    // Verify user is assigned to this assignment
    if (assignment.assignedMembers.length === 0) {
      return NextResponse.json(
        { error: 'Not assigned', message: 'You are not assigned to this assignment' },
        { status: 403 }
      )
    }

    // Check if assignment is published
    if (assignment.status !== AssignmentStatus.PUBLISHED) {
      return NextResponse.json(
        { error: 'Assignment not available', message: 'This assignment is not yet published' },
        { status: 400 }
      )
    }

    // Check for existing submission and multiple attempts setting
    const settings = assignment.settings as any
    const hasExistingSubmission = assignment.submissions.length > 0
    
    if (hasExistingSubmission && !settings.allowMultipleAttempts) {
      return NextResponse.json(
        { error: 'Already submitted', message: 'You have already completed this assignment' },
        { status: 400 }
      )
    }

    // Verify practice session exists and belongs to user
    const practiceSession = await prisma.practiceSession.findUnique({
      where: { id: sessionId },
      select: { id: true, userId: true, status: true }
    })

    if (!practiceSession || practiceSession.userId !== user.id) {
      return NextResponse.json(
        { error: 'Invalid session', message: 'Practice session not found or unauthorized' },
        { status: 400 }
      )
    }

    // Grade the assignment
    let totalScore = 0
    let maxPossibleScore = 0
    const gradedAnswers: Array<{
      questionId: string
      submittedAnswer: string
      isCorrect: boolean
      pointsEarned: number
    }> = []

    for (const assignmentQuestion of assignment.questions) {
      const questionId = assignmentQuestion.question.id
      const submittedAnswer = answers[questionId] || ''
      const pointValue = assignmentQuestion.pointValue
      
      maxPossibleScore += pointValue

      // Check if answer is correct (case-insensitive, trimmed)
      const normalizedSubmitted = submittedAnswer.trim().toLowerCase()
      const correctAnswers = [
        assignmentQuestion.question.answer.trim().toLowerCase(),
        ...assignmentQuestion.question.questionAnswers.map(qa => qa.answer.trim().toLowerCase())
      ]

      const isCorrect = correctAnswers.includes(normalizedSubmitted)
      const pointsEarned = isCorrect ? pointValue : 0
      
      totalScore += pointsEarned

      gradedAnswers.push({
        questionId,
        submittedAnswer,
        isCorrect,
        pointsEarned
      })
    }

    const finalScore = maxPossibleScore > 0 ? (totalScore / maxPossibleScore) * 100 : 0

    // Save submission and answers in transaction
    const submission = await prisma.$transaction(async (tx) => {
      // Delete existing submission if multiple attempts allowed
      if (hasExistingSubmission && settings.allowMultipleAttempts) {
        await tx.assignmentSubmission.deleteMany({
          where: { assignmentId, userId: user.id }
        })
      }

      // Create new submission
      const newSubmission = await tx.assignmentSubmission.create({
        data: {
          assignmentId,
          userId: user.id,
          sessionId,
          score: finalScore,
          timeSpent,
          submittedAt: new Date()
        }
      })

      // Create answer records
      await tx.assignmentAnswer.createMany({
        data: gradedAnswers.map(ga => ({
          submissionId: newSubmission.id,
          questionId: ga.questionId,
          submittedAnswer: ga.submittedAnswer,
          isCorrect: ga.isCorrect,
          pointsEarned: ga.pointsEarned,
          answeredAt: new Date()
        }))
      })

      // Update practice session to completed
      await tx.practiceSession.update({
        where: { id: sessionId },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
          timeSpent
        }
      })

      return newSubmission
    })

    return NextResponse.json({
      success: true,
      submission: {
        id: submission.id,
        score: finalScore,
        totalPoints: totalScore,
        maxPoints: maxPossibleScore,
        timeSpent,
        submittedAt: submission.submittedAt,
        questionCount: assignment.questions.length,
        correctAnswers: gradedAnswers.filter(ga => ga.isCorrect).length
      },
      message: 'Assignment submitted successfully'
    })

  } catch (error) {
    console.error('Error submitting assignment:', error)
    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to submit assignment' },
      { status: 500 }
    )
  }
}