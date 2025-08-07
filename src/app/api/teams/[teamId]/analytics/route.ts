import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { prisma } from '@/lib/prisma'
import { TeamMemberRole } from '@prisma/client'
import { createErrorResponse, createSuccessResponse } from '@/lib/api-helpers'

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

// GET /api/teams/[teamId]/analytics - Get team analytics data
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return createErrorResponse('Unauthorized', 'Please log in to view team analytics', 401)
    }

    const user = await prisma.user.findUnique({
      where: { auth0Sub: session.user.sub },
      select: { id: true }
    })

    if (!user) {
      return createErrorResponse('User not found', 'User account not found', 404)
    }

    const { teamId } = await params
    const { searchParams } = new URL(request.url)
    const timeRange = searchParams.get('timeRange') || '30d'

    // Check if user can view team analytics (teachers and admins only)
    const { hasPermission } = await checkTeamPermission(
      teamId, 
      user.id, 
      [TeamMemberRole.OWNER, TeamMemberRole.TEACHER, TeamMemberRole.ADMIN]
    )

    if (!hasPermission) {
      return createErrorResponse('Forbidden', 'Only team teachers can view analytics', 403)
    }

    // Calculate date range
    const now = new Date()
    const daysBack = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : timeRange === '90d' ? 90 : 365
    const startDate = new Date(now.getTime() - (daysBack * 24 * 60 * 60 * 1000))

    // Get team information
    const team = await prisma.team.findUnique({
      where: { id: teamId },
      include: {
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true }
            }
          }
        },
        assignments: {
          include: {
            submissions: {
              where: { submittedAt: { gte: startDate } },
              include: {
                user: { select: { id: true, name: true } }
              }
            }
          }
        }
      }
    })

    if (!team) {
      return createErrorResponse('Team not found', 'Team not found', 404)
    }

    // Get student members
    const students = team.members.filter(m => m.role === TeamMemberRole.STUDENT)
    const studentIds = students.map(s => s.userId)

    // Get practice sessions for team members in date range
    const practiceSessions = await prisma.practiceSession.findMany({
      where: {
        userId: { in: studentIds },
        startedAt: { gte: startDate },
        status: 'COMPLETED'
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        category: { select: { id: true, name: true } }
      },
      orderBy: { startedAt: 'desc' }
    })

    // Get answer attempts for detailed analysis
    const answerAttempts = await prisma.answerAttempt.findMany({
      where: {
        userId: { in: studentIds },
        attemptedAt: { gte: startDate }
      },
      include: {
        user: { select: { id: true, name: true } },
        question: { 
          select: { 
            id: true, 
            categoryId: true,
            difficulty: true,
            category: { select: { name: true } }
          } 
        }
      }
    })

    // Calculate team overview stats
    const totalQuestions = answerAttempts.length
    const correctAnswers = answerAttempts.filter(a => a.isCorrect).length
    const totalTime = practiceSessions.reduce((sum, session) => sum + session.timeSpent, 0)
    const totalSessions = practiceSessions.length
    const averageAccuracy = totalQuestions > 0 ? (correctAnswers / totalQuestions) * 100 : 0

    // Calculate member performance
    const memberPerformance = students.map(student => {
      const studentAttempts = answerAttempts.filter(a => a.userId === student.userId)
      const studentSessions = practiceSessions.filter(s => s.userId === student.userId)
      const studentCorrect = studentAttempts.filter(a => a.isCorrect).length
      const studentTotal = studentAttempts.length
      const studentTime = studentSessions.reduce((sum, session) => sum + session.timeSpent, 0)

      return {
        userId: student.userId,
        name: student.user.name,
        email: student.user.email,
        questionsAnswered: studentTotal,
        accuracy: studentTotal > 0 ? (studentCorrect / studentTotal) * 100 : 0,
        timeSpent: studentTime,
        sessionsCompleted: studentSessions.length,
        averageSessionTime: studentSessions.length > 0 ? studentTime / studentSessions.length : 0,
        lastActive: studentSessions.length > 0 ? 
          Math.max(...studentSessions.map(s => s.startedAt.getTime())) : 0
      }
    })

    // Calculate category performance
    const categoryStats = new Map()
    answerAttempts.forEach(attempt => {
      const category = attempt.question.category.name
      if (!categoryStats.has(category)) {
        categoryStats.set(category, { total: 0, correct: 0, categoryId: attempt.question.categoryId })
      }
      const stats = categoryStats.get(category)
      stats.total += 1
      if (attempt.isCorrect) stats.correct += 1
    })

    const categoryPerformance = Array.from(categoryStats.entries()).map(([name, stats]) => ({
      name,
      categoryId: stats.categoryId,
      questionsAnswered: stats.total,
      accuracy: stats.total > 0 ? (stats.correct / stats.total) * 100 : 0,
      timeSpent: 0 // Could be calculated if needed
    }))

    // Calculate daily activity for heatmap
    const dailyActivity = new Map()
    practiceSessions.forEach(session => {
      const date = session.startedAt.toISOString().split('T')[0]
      if (!dailyActivity.has(date)) {
        dailyActivity.set(date, { date, sessions: 0, questions: 0, timeSpent: 0 })
      }
      const activity = dailyActivity.get(date)
      activity.sessions += 1
      activity.questions += session.questionsCount
      activity.timeSpent += session.timeSpent
    })

    const activityData = Array.from(dailyActivity.values()).sort((a, b) => 
      new Date(a.date).getTime() - new Date(b.date).getTime()
    )

    // Assignment performance
    const assignmentPerformance = team.assignments.map(assignment => {
      const submissions = assignment.submissions
      const avgScore = submissions.length > 0 
        ? submissions.reduce((sum, sub) => sum + (sub.score || 0), 0) / submissions.length 
        : 0
      
      return {
        id: assignment.id,
        title: assignment.title,
        submissionCount: submissions.length,
        averageScore: avgScore,
        dueDate: assignment.dueDate,
        status: assignment.status,
        submissions: submissions.map(sub => ({
          userId: sub.userId,
          userName: sub.user.name,
          score: sub.score,
          timeSpent: sub.timeSpent,
          submittedAt: sub.submittedAt
        }))
      }
    })

    // Calculate trends (compare to previous period)
    const previousStartDate = new Date(startDate.getTime() - (daysBack * 24 * 60 * 60 * 1000))
    const previousSessions = await prisma.practiceSession.findMany({
      where: {
        userId: { in: studentIds },
        startedAt: { gte: previousStartDate, lt: startDate },
        status: 'COMPLETED'
      }
    })

    const previousQuestions = previousSessions.reduce((sum, s) => sum + s.questionsCount, 0)
    const currentQuestions = practiceSessions.reduce((sum, s) => sum + s.questionsCount, 0)
    const questionsGrowth = previousQuestions > 0 
      ? ((currentQuestions - previousQuestions) / previousQuestions) * 100 
      : 0

    const analytics = {
      overview: {
        totalQuestions,
        correctAnswers,
        averageAccuracy,
        totalTime: Math.round(totalTime / 60), // Convert to minutes
        totalSessions,
        activeMemberCount: memberPerformance.filter(m => m.sessionsCompleted > 0).length,
        totalMemberCount: students.length,
        questionsGrowth,
        timeRange
      },
      memberPerformance: memberPerformance.sort((a, b) => b.accuracy - a.accuracy),
      categoryPerformance: categoryPerformance.sort((a, b) => b.accuracy - a.accuracy),
      activityData,
      assignmentPerformance: assignmentPerformance.sort((a, b) => 
        (b.dueDate?.getTime() || 0) - (a.dueDate?.getTime() || 0)
      ),
      recentActivity: practiceSessions.slice(0, 20).map(session => ({
        id: session.id,
        userId: session.userId,
        userName: session.user.name,
        categoryName: session.category.name,
        questionsCount: session.questionsCount,
        correctAnswers: session.correctAnswers,
        accuracy: session.questionsCount > 0 ? (session.correctAnswers / session.questionsCount) * 100 : 0,
        timeSpent: Math.round(session.timeSpent / 60),
        startedAt: session.startedAt
      }))
    }

    return createSuccessResponse(analytics, 'Team analytics retrieved successfully')

  } catch (error) {
    console.error('Error fetching team analytics:', error)
    return createErrorResponse('Internal server error', 'Failed to fetch team analytics', 500)
  }
}