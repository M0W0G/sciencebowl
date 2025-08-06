// Analytics service layer for database operations
// Provides a clean interface for analytics data management

import { prisma } from '@/lib/prisma'
import { logger } from '@/lib/logger'
import { 
  PracticeSessionData, 
  AnswerAttemptData, 
  UserAnalyticsData, 
  CategoryAnalyticsData,
  SessionConfiguration,
  StreakCalculation,
  AccuracyTrend,
  CategoryImprovement
} from '@/types/analytics'

export class AnalyticsService {
  // Session Management
  static async createPracticeSession(
    userId: string,
    categoryId: string,
    sessionType: 'FLASHCARD' | 'TIMED' | 'ADAPTIVE',
    configuration: SessionConfiguration
  ): Promise<string> {
    try {
      const session = await prisma.practiceSession.create({
        data: {
          userId,
          categoryId,
          sessionType,
          configuration: configuration as any,
          status: 'ACTIVE',
        },
      })
      return session.id
    } catch (error) {
      logger.error('Error creating practice session', error)
      throw new Error('Failed to create practice session')
    }
  }

  static async recordAnswerAttempt(
    userId: string,
    sessionId: string,
    questionId: string,
    submittedAnswer: string,
    isCorrect: boolean,
    responseTime?: number
  ): Promise<void> {
    try {
      await prisma.$transaction(async (tx) => {
        // Create answer attempt
        await tx.answerAttempt.create({
          data: {
            userId,
            sessionId,
            questionId,
            submittedAnswer,
            isCorrect,
            responseTime,
          },
        })

        // Update session statistics
        await tx.practiceSession.update({
          where: { id: sessionId },
          data: {
            questionsCount: { increment: 1 },
            correctAnswers: isCorrect ? { increment: 1 } : undefined,
          },
        })
        
        // Update question response count for potential recalibration
        await tx.questionDifficulty.upsert({
          where: { questionId },
          update: {
            responseCount: { increment: 1 }
          },
          create: {
            questionId,
            irtDifficulty: 0.0,
            discriminationIndex: 1.0,
            guessingParameter: 0.25,
            responseCount: 1
          }
        })
      })
      
      // Trigger recalibration check asynchronously (non-blocking)
      this.triggerRecalibrationCheck(questionId, userId, isCorrect)
      
    } catch (error) {
      logger.error('Error recording answer attempt', error)
      throw new Error('Failed to record answer attempt')
    }
  }
  
  private static async triggerRecalibrationCheck(
    questionId: string, 
    userId: string, 
    isCorrect: boolean
  ): Promise<void> {
    try {
      // Check if this question needs recalibration (every 10 responses)
      const difficulty = await prisma.questionDifficulty.findUnique({
        where: { questionId },
        select: { responseCount: true }
      })
      
      if (difficulty && difficulty.responseCount % 10 === 0 && difficulty.responseCount >= 10) {
        // Get user's current ability for better calibration
        const userAbility = await this.getUserAbility(userId)
        
        // Import and trigger calibration job
        const { scheduleQuestionCalibration } = await import('@/lib/background-jobs')
        const jobId = scheduleQuestionCalibration(questionId, 'medium')
        
        logger.calibration('Triggered recalibration', {
          questionId,
          responseCount: difficulty.responseCount,
          jobId
        })
      }
      
    } catch (error) {
      // Don't throw - this is background work and shouldn't break the main flow
      logger.warn('Failed to trigger recalibration check', { error })
    }
  }
  
  private static async getUserAbility(userId: string): Promise<number> {
    try {
      const userState = await prisma.adaptiveUserState.findUnique({
        where: { userId },
        select: { globalAbility: true }
      })
      
      return userState?.globalAbility || 0.0
    } catch (error) {
      logger.warn('Failed to get user ability', { error })
      return 0.0
    }
  }

  static async completeSession(
    sessionId: string,
    finalTimeSpent: number
  ): Promise<PracticeSessionData> {
    // Complete session with final time tracking
    
    try {
      // Step 1: Fast transaction to update session status only
      // Update session status to COMPLETED
      
      const updatedSession = await prisma.$transaction(async (tx) => {
        // Check if session exists and is active
        const existingSession = await tx.practiceSession.findUnique({
          where: { id: sessionId },
          select: { id: true, status: true, userId: true, categoryId: true }
        })
        
        if (!existingSession) {
          throw new Error(`Session ${sessionId} not found`)
        }
        
        if (existingSession.status !== 'ACTIVE') {
          // Session already processed
          // Return the session as-is if already completed
          if (existingSession.status === 'COMPLETED') {
            const completedSession = await tx.practiceSession.findUnique({
              where: { id: sessionId }
            })
            return completedSession!
          }
          throw new Error(`Session is ${existingSession.status}, cannot complete`)
        }
        
        // Session is active, proceed with completion
        
        // Update session as completed - ONLY session data, no analytics
        const session = await tx.practiceSession.update({
          where: { id: sessionId },
          data: {
            status: 'COMPLETED',
            completedAt: new Date(),
            timeSpent: finalTimeSpent,
          },
        })
        
        // Session marked as completed
        return session
      }, {
        maxWait: 3000,
        timeout: 5000  // Much shorter timeout for critical session update
      })
      
      // Step 2: Update analytics separately (outside transaction)
      // Update analytics asynchronously
      
      try {
        // Update user analytics
        // Update user analytics
        await this.updateUserAnalytics(updatedSession.userId, updatedSession)

        // Update category analytics
        // Update category analytics
        await this.updateCategoryAnalytics(
          updatedSession.userId,
          updatedSession.categoryId,
          updatedSession
        )
        
        // Analytics updated successfully
      } catch (analyticsError) {
        // Analytics failure shouldn't affect session completion
        console.error('Analytics update failed but session completed:', analyticsError)
        // We could queue this for retry later, but session is already marked complete
      }
      
      // Session completion successful

      return updatedSession as PracticeSessionData
    } catch (error) {
      console.error('Error completing session:', error)
      
      // Check if the session was actually completed despite the error
      try {
        const finalCheck = await prisma.practiceSession.findUnique({
          where: { id: sessionId },
          select: { status: true, timeSpent: true, completedAt: true }
        })
        
        if (finalCheck?.status === 'COMPLETED') {
          // Session was completed despite error
          const completedSession = await prisma.practiceSession.findUnique({
            where: { id: sessionId }
          })
          return completedSession as PracticeSessionData
        }
      } catch (checkError) {
        console.error('Error checking session status:', checkError)
      }
      
      throw new Error(`Failed to complete session: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  // Analytics Updates
  static async updateUserAnalytics(
    userId: string,
    session: any
  ): Promise<void> {
    try {
      // Calculate streak outside of transaction first
      const streakData = await this.calculateStreak(userId)
      
      // Use a separate transaction with longer timeout for analytics
      await prisma.$transaction(async (tx) => {
        const existingAnalytics = await tx.userAnalytics.findUnique({
          where: { userId },
        })

        if (existingAnalytics) {
          // Calculate new averages
          const newTotalQuestions = existingAnalytics.totalQuestions + session.questionsCount
          const newTotalCorrect = existingAnalytics.totalCorrect + session.correctAnswers
          const newTotalTimeSpent = existingAnalytics.totalTimeSpent + session.timeSpent
          const newTotalSessions = existingAnalytics.totalSessions + 1

          await tx.userAnalytics.update({
            where: { userId },
            data: {
              totalQuestions: newTotalQuestions,
              totalCorrect: newTotalCorrect,
              totalTimeSpent: newTotalTimeSpent,
              totalSessions: newTotalSessions,
              currentStreak: streakData.currentStreak,
              longestStreak: Math.max(existingAnalytics.longestStreak, streakData.longestStreak),
              lastPracticeDate: new Date(),
              averageAccuracy: (newTotalCorrect / newTotalQuestions) * 100,
              averageSessionLength: newTotalTimeSpent / newTotalSessions / 60, // in minutes
            },
          })
        } else {
          // Create new analytics record
          await tx.userAnalytics.create({
            data: {
              userId,
              totalQuestions: session.questionsCount,
              totalCorrect: session.correctAnswers,
              totalTimeSpent: session.timeSpent,
              totalSessions: 1,
              currentStreak: streakData.currentStreak,
              longestStreak: streakData.longestStreak,
              lastPracticeDate: new Date(),
              averageAccuracy: (session.correctAnswers / session.questionsCount) * 100,
              averageSessionLength: session.timeSpent / 60, // in minutes
            },
          })
        }
      }, {
        maxWait: 3000,
        timeout: 5000 // Faster timeout since no complex calculations inside
      })
    } catch (error) {
      console.error('Error updating user analytics:', error)
      throw new Error('Failed to update user analytics')
    }
  }

  static async updateCategoryAnalytics(
    userId: string,
    categoryId: string,
    session: any
  ): Promise<void> {
    try {
      await prisma.$transaction(async (tx) => {
        const existingAnalytics = await tx.categoryAnalytics.findUnique({
          where: { userId_categoryId: { userId, categoryId } },
        })

        if (existingAnalytics) {
          const newQuestionsAnswered = existingAnalytics.questionsAnswered + session.questionsCount
          const newCorrectAnswers = existingAnalytics.correctAnswers + session.correctAnswers
          const newTimeSpent = existingAnalytics.timeSpent + session.timeSpent

          await tx.categoryAnalytics.update({
            where: { userId_categoryId: { userId, categoryId } },
            data: {
              questionsAnswered: newQuestionsAnswered,
              correctAnswers: newCorrectAnswers,
              timeSpent: newTimeSpent,
              accuracy: (newCorrectAnswers / newQuestionsAnswered) * 100,
              averageResponseTime: newTimeSpent / newQuestionsAnswered * 1000, // in ms
              lastPracticed: new Date(),
            },
          })
        } else {
          await tx.categoryAnalytics.create({
            data: {
              userId,
              categoryId,
              questionsAnswered: session.questionsCount,
              correctAnswers: session.correctAnswers,
              timeSpent: session.timeSpent,
              accuracy: (session.correctAnswers / session.questionsCount) * 100,
              averageResponseTime: session.timeSpent / session.questionsCount * 1000, // in ms
              lastPracticed: new Date(),
            },
          })
        }
      }, {
        maxWait: 3000,
        timeout: 5000 // Fast timeout for category analytics
      })
    } catch (error) {
      console.error('Error updating category analytics:', error)
      throw new Error('Failed to update category analytics')
    }
  }

  // Analytics Queries
  static async getUserAnalytics(userId: string): Promise<UserAnalyticsData | null> {
    try {
      const analytics = await prisma.userAnalytics.findUnique({
        where: { userId },
      })
      return analytics as UserAnalyticsData | null
    } catch (error) {
      console.error('Error fetching user analytics:', error)
      return null
    }
  }

  static async getCategoryAnalytics(
    userId: string,
    categoryId?: string
  ): Promise<CategoryAnalyticsData[]> {
    try {
      const analytics = await prisma.categoryAnalytics.findMany({
        where: {
          userId,
          ...(categoryId && { categoryId }),
        },
        include: {
          category: {
            select: {
              name: true,
            },
          },
        },
        orderBy: {
          accuracy: 'desc',
        },
      })

      return analytics as CategoryAnalyticsData[]
    } catch (error) {
      console.error('Error fetching category analytics:', error)
      return []
    }
  }

  static async getRecentSessions(
    userId: string,
    limit: number = 10
  ): Promise<PracticeSessionData[]> {
    try {
      const sessions = await prisma.practiceSession.findMany({
        where: {
          userId,
          status: 'COMPLETED',
        },
        include: {
          category: {
            select: {
              name: true,
            },
          },
        },
        orderBy: {
          completedAt: 'desc',
        },
        take: limit,
      })

      return sessions.map(session => ({
        ...session,
        configuration: session.configuration as SessionConfiguration
      })) as PracticeSessionData[]
    } catch (error) {
      console.error('Error fetching recent sessions:', error)
      return []
    }
  }

  // Streak Calculation
  static async calculateStreak(userId: string): Promise<StreakCalculation> {
    try {
      const sessions = await prisma.practiceSession.findMany({
        where: {
          userId,
          status: 'COMPLETED',
        },
        select: {
          completedAt: true,
        },
        orderBy: {
          completedAt: 'desc',
        },
      })

      const practiceDays = new Set(
        sessions
          .filter(s => s.completedAt)
          .map(s => s.completedAt!.toISOString().split('T')[0])
      )

      const sortedDays = Array.from(practiceDays).sort().reverse()
      
      let currentStreak = 0
      let longestStreak = 0
      let tempStreak = 0
      
      const today = new Date().toISOString().split('T')[0]
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      
      // Check if practiced today or yesterday to maintain streak
      if (sortedDays.includes(today) || sortedDays.includes(yesterday)) {
        let checkDate = new Date()
        
        for (let i = 0; i < 365; i++) { // Check up to a year
          const dateStr = checkDate.toISOString().split('T')[0]
          
          if (sortedDays.includes(dateStr)) {
            currentStreak++
            tempStreak++
            longestStreak = Math.max(longestStreak, tempStreak)
          } else {
            if (i === 0) break // If no practice today, no current streak
            tempStreak = 0
          }
          
          checkDate.setDate(checkDate.getDate() - 1)
        }
      }

      return {
        currentStreak,
        longestStreak: Math.max(longestStreak, currentStreak),
        streakDays: sortedDays.slice(0, currentStreak).map(d => new Date(d)),
      }
    } catch (error) {
      console.error('Error calculating streak:', error)
      return { currentStreak: 0, longestStreak: 0, streakDays: [] }
    }
  }

  // Analytics Aggregations
  static async getHeatmapData(
    userId: string,
    timeRange: string = '1y',
    startDate?: Date
  ): Promise<Array<{ date: string; questions: number; sessions: number }>> {
    try {
      const filterDate = startDate || (() => {
        const getDaysFromTimeRange = (range: string) => {
          switch (range) {
            case 'today': return 1
            case '7d': return 7
            case '30d': return 30
            case '90d': return 90
            case '1y': return 365
            default: return 365
          }
        }
        
        const days = getDaysFromTimeRange(timeRange)
        const date = new Date()
        
        if (timeRange === 'today') {
          date.setHours(0, 0, 0, 0)
        } else {
          // Include today: go back (days - 1) so today is included
          date.setDate(date.getDate() - (days - 1))
          date.setHours(0, 0, 0, 0)
        }
        
        return date
      })()

      const sessions = await prisma.practiceSession.findMany({
        where: {
          userId,
          status: 'COMPLETED',
          completedAt: {
            gte: filterDate,
          },
        },
        select: {
          completedAt: true,
          questionsCount: true,
        },
        orderBy: {
          completedAt: 'desc', // Most recent first for efficient processing
        },
      })

      const dailyData = sessions.reduce((acc, session) => {
        if (!session.completedAt) return acc
        
        const date = session.completedAt.toISOString().split('T')[0]
        
        if (!acc[date]) {
          acc[date] = { date, questions: 0, sessions: 0 }
        }
        
        acc[date].questions += session.questionsCount
        acc[date].sessions += 1
        
        return acc
      }, {} as Record<string, { date: string; questions: number; sessions: number }>)

      return Object.values(dailyData)
    } catch (error) {
      console.error('Error fetching heatmap data:', error)
      return []
    }
  }

  static async getAccuracyTrend(
    userId: string,
    timeRange: string = '30d',
    startDate?: Date
  ): Promise<AccuracyTrend[]> {
    try {
      const filterDate = startDate || (() => {
        const getDaysFromTimeRange = (range: string) => {
          switch (range) {
            case 'today': return 1
            case '7d': return 7
            case '30d': return 30
            case '90d': return 90
            case '1y': return 365
            default: return 30
          }
        }
        
        const days = getDaysFromTimeRange(timeRange)
        const date = new Date()
        
        if (timeRange === 'today') {
          date.setHours(0, 0, 0, 0)
        } else {
          // Include today: go back (days - 1) so today is included
          date.setDate(date.getDate() - (days - 1))
          date.setHours(0, 0, 0, 0)
        }
        
        return date
      })()

      const sessions = await prisma.practiceSession.findMany({
        where: {
          userId,
          status: 'COMPLETED',
          completedAt: {
            gte: filterDate,
          },
        },
        select: {
          completedAt: true,
          questionsCount: true,
          correctAnswers: true,
        },
        orderBy: {
          completedAt: 'asc',
        },
      })

      // Group by week for trend analysis
      const weeklyData = sessions.reduce((acc, session) => {
        if (!session.completedAt) return acc
        
        const week = this.getWeekStart(session.completedAt)
        
        if (!acc[week]) {
          acc[week] = { totalQuestions: 0, totalCorrect: 0 }
        }
        
        acc[week].totalQuestions += session.questionsCount
        acc[week].totalCorrect += session.correctAnswers
        
        return acc
      }, {} as Record<string, { totalQuestions: number; totalCorrect: number }>)

      return Object.entries(weeklyData).map(([week, data]) => ({
        period: week,
        accuracy: (data.totalCorrect / data.totalQuestions) * 100,
        questionsAnswered: data.totalQuestions,
      }))
    } catch (error) {
      console.error('Error fetching accuracy trend:', error)
      return []
    }
  }

  // Utility Methods
  private static getWeekStart(date: Date): string {
    const d = new Date(date)
    const day = d.getDay()
    const diff = d.getDate() - day
    const weekStart = new Date(d.setDate(diff))
    return weekStart.toISOString().split('T')[0]
  }

  // Session Validation
  static async validateSession(sessionId: string, userId: string): Promise<boolean> {
    try {
      const session = await prisma.practiceSession.findUnique({
        where: { id: sessionId },
        select: { userId: true, status: true },
      })

      return session?.userId === userId && session?.status === 'ACTIVE'
    } catch (error) {
      console.error('Error validating session:', error)
      return false
    }
  }

  // Cleanup Methods
  static async cleanupAbandonedSessions(olderThanHours: number = 24): Promise<void> {
    try {
      const cutoffDate = new Date()
      cutoffDate.setHours(cutoffDate.getHours() - olderThanHours)

      await prisma.practiceSession.updateMany({
        where: {
          status: 'ACTIVE',
          createdAt: {
            lt: cutoffDate,
          },
        },
        data: {
          status: 'ABANDONED',
        },
      })
    } catch (error) {
      console.error('Error cleaning up abandoned sessions:', error)
    }
  }
}