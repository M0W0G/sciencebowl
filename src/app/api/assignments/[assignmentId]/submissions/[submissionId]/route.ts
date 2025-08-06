import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { prisma } from '@/lib/prisma'
import { TeamMemberRole } from '@prisma/client'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ assignmentId: string; submissionId: string }> }
) {
  try {
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to view submission' },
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

    const resolvedParams = await params
    const { assignmentId, submissionId } = resolvedParams

    // Get submission with all details
    const submission = await prisma.assignmentSubmission.findUnique({
      where: { id: submissionId },
      include: {
        assignment: {
          include: {
            team: {
              select: {
                id: true,
                name: true
              }
            },
            questions: {
              include: {
                question: {
                  include: {
                    category: {
                      select: { name: true }
                    }
                  }
                }
              },
              orderBy: { orderIndex: 'asc' }
            }
          }
        },
        answers: {
          include: {
            question: {
              include: {
                category: {
                  select: { name: true }
                }
              }
            }
          },
          orderBy: { answeredAt: 'asc' }
        },
        user: {
          select: { id: true, name: true, email: true }
        }
      }
    })

    if (!submission) {
      return NextResponse.json(
        { error: 'Not found', message: 'Submission not found' },
        { status: 404 }
      )
    }

    // Check permissions - user can view their own submission or teachers can view any
    const userMembership = await prisma.teamMember.findUnique({
      where: {
        teamId_userId: {
          teamId: submission.assignment.teamId,
          userId: user.id
        }
      },
      select: { role: true }
    })

    if (!userMembership) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'You do not have access to this assignment' },
        { status: 403 }
      )
    }

    const teacherRoles = [TeamMemberRole.OWNER, TeamMemberRole.TEACHER, TeamMemberRole.ADMIN]
    const isTeacher = teacherRoles.some(role => role === userMembership.role)
    
    if (submission.userId !== user.id && !isTeacher) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'You do not have permission to view this submission' },
        { status: 403 }
      )
    }

    // Format the response
    const formattedSubmission = {
      id: submission.id,
      score: submission.score,
      timeSpent: submission.timeSpent,
      submittedAt: submission.submittedAt,
      assignment: {
        id: submission.assignment.id,
        title: submission.assignment.title,
        totalQuestions: submission.assignment.questions.length,
        totalPoints: submission.assignment.questions.reduce((sum, q) => sum + q.pointValue, 0)
      },
      answers: submission.answers.map(answer => ({
        questionId: answer.questionId,
        question: {
          text: answer.question.prompt,
          correctAnswer: answer.question.answer,
          explanation: answer.question.explanation,
          category: answer.question.category
        },
        answer: answer.submittedAnswer,
        isCorrect: answer.isCorrect,
        pointsEarned: answer.pointsEarned
      }))
    }

    return NextResponse.json({
      success: true,
      submission: formattedSubmission
    })

  } catch (error) {
    console.error('Error fetching submission:', error)
    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to fetch submission' },
      { status: 500 }
    )
  }
}