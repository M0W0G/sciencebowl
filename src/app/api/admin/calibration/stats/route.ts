import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { prisma } from '@/lib/prisma'
import { getCalibrationQueueStats } from '@/lib/background-jobs'

/**
 * Admin endpoint for calibration system monitoring
 * Provides statistics and insights about question difficulty calibration
 */
export async function GET(request: NextRequest) {
  try {
    // Check authentication and admin role
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const user = await prisma.user.findUnique({
      where: { auth0Sub: session.user.sub },
      select: { id: true, role: true }
    })

    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Forbidden - Admin access required' },
        { status: 403 }
      )
    }

    // Get calibration queue statistics
    const queueStats = getCalibrationQueueStats()

    // Get database statistics
    const [
      totalQuestions,
      questionsWithDifficulty,
      questionsByResponseCount,
      recentCalibrations,
      calibrationStatusCounts
    ] = await Promise.all([
      // Total questions in system
      prisma.question.count(),
      
      // Questions with difficulty parameters
      prisma.questionDifficulty.count(),
      
      // Questions grouped by response count
      prisma.$queryRaw<Array<{ response_count: number; count: number }>>`
        SELECT 
          CASE 
            WHEN response_count = 0 THEN 0
            WHEN response_count < 10 THEN 1
            WHEN response_count < 50 THEN 2
            WHEN response_count < 100 THEN 3
            WHEN response_count < 500 THEN 4
            ELSE 5
          END as response_count,
          COUNT(*) as count
        FROM question_difficulties
        GROUP BY 1
        ORDER BY 1
      `,
      
      // Recent calibrations
      prisma.questionDifficulty.findMany({
        where: {
          lastCalibrated: {
            gte: new Date(Date.now() - 24 * 60 * 60 * 1000) // Last 24 hours
          }
        },
        include: {
          question: {
            select: {
              id: true,
              difficulty: true,
              questionType: true,
              category: {
                select: { name: true }
              }
            }
          }
        },
        orderBy: { lastCalibrated: 'desc' },
        take: 50
      }),
      
      // Calibration status distribution
      prisma.$queryRaw<Array<{ calibration_status: string; count: number }>>`
        SELECT 
          COALESCE(calibration_status, 'unknown') as calibration_status,
          COUNT(*) as count
        FROM question_difficulties
        GROUP BY calibration_status
        ORDER BY count DESC
      `
    ])

    // Calculate response count distribution labels
    const responseCountLabels = [
      '0 responses',
      '1-9 responses', 
      '10-49 responses',
      '50-99 responses',
      '100-499 responses',
      '500+ responses'
    ]

    const responseDistribution = questionsByResponseCount.map((item, index) => ({
      label: responseCountLabels[item.response_count] || 'Unknown',
      count: Number(item.count),
      needsCalibration: item.response_count >= 2 // 10+ responses
    }))

    // Get questions needing calibration
    const questionsNeedingCalibration = await prisma.questionDifficulty.count({
      where: {
        AND: [
          { responseCount: { gte: 10 } },
          {
            OR: [
              { calibrationStatus: 'needs_calibration' },
              { 
                lastCalibrated: { 
                  lt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // Older than 1 week
                }
              }
            ]
          }
        ]
      }
    })

    // Calculate calibration quality metrics
    const qualityMetrics = await prisma.$queryRaw<Array<{
      avg_discrimination: number
      avg_difficulty: number
      std_discrimination: number
      std_difficulty: number
    }>>`
      SELECT 
        AVG(discrimination_index) as avg_discrimination,
        AVG(irt_difficulty) as avg_difficulty,
        STDDEV(discrimination_index) as std_discrimination,
        STDDEV(irt_difficulty) as std_difficulty
      FROM question_difficulties
      WHERE response_count >= 10
    `

    const quality = qualityMetrics[0] || {
      avg_discrimination: 0,
      avg_difficulty: 0,
      std_discrimination: 0,
      std_difficulty: 0
    }

    return NextResponse.json({
      overview: {
        totalQuestions,
        questionsWithDifficulty,
        questionsNeedingCalibration,
        calibrationCoverage: totalQuestions > 0 ? 
          Math.round((questionsWithDifficulty / totalQuestions) * 100) : 0
      },
      queue: queueStats,
      responseDistribution,
      calibrationStatus: calibrationStatusCounts.map(item => ({
        status: item.calibration_status,
        count: Number(item.count)
      })),
      qualityMetrics: {
        averageDiscrimination: Number(quality.avg_discrimination || 0).toFixed(3),
        averageDifficulty: Number(quality.avg_difficulty || 0).toFixed(3),
        discriminationStdDev: Number(quality.std_discrimination || 0).toFixed(3),
        difficultyStdDev: Number(quality.std_difficulty || 0).toFixed(3)
      },
      recentCalibrations: recentCalibrations.map(item => ({
        questionId: item.questionId,
        originalDifficulty: item.question.difficulty,
        irtDifficulty: Number(item.irtDifficulty).toFixed(3),
        discrimination: Number(item.discriminationIndex).toFixed(3),
        guessing: Number(item.guessingParameter).toFixed(3),
        responseCount: item.responseCount,
        category: item.question.category.name,
        questionType: item.question.questionType,
        lastCalibrated: item.lastCalibrated,
        empiricalDifficulty: item.empiricalDifficulty ? 
          Number(item.empiricalDifficulty).toFixed(3) : null
      })),
      timestamp: new Date().toISOString()
    })

  } catch (error) {
    console.error('Error getting calibration stats:', error)
    
    return NextResponse.json(
      { error: 'Failed to get calibration statistics' },
      { status: 500 }
    )
  }
}

/**
 * Trigger manual batch calibration
 */
export async function POST(request: NextRequest) {
  try {
    // Check authentication and admin role
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const user = await prisma.user.findUnique({
      where: { auth0Sub: session.user.sub },
      select: { id: true, role: true }
    })

    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Forbidden - Admin access required' },
        { status: 403 }
      )
    }

    const { maxQuestions = 25 } = await request.json()

    // Trigger batch calibration
    const { scheduleBatchCalibration } = await import('@/lib/background-jobs')
    const jobId = scheduleBatchCalibration(undefined, maxQuestions)

    console.log(`Admin triggered batch calibration (job: ${jobId})`)

    return NextResponse.json({
      success: true,
      jobId,
      maxQuestions,
      message: 'Batch calibration job scheduled successfully'
    })

  } catch (error) {
    console.error('Error triggering manual calibration:', error)
    
    return NextResponse.json(
      { error: 'Failed to trigger batch calibration' },
      { status: 500 }
    )
  }
}