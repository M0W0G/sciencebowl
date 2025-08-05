import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { scheduleBatchCalibration, getCalibrationQueueStats } from '@/lib/background-jobs'

// Input validation schema
const batchRequestSchema = z.object({
  questionIds: z.array(z.string()).optional(),
  maxQuestions: z.number().min(1).max(100).optional().default(50)
})

/**
 * Internal API endpoint for triggering batch question recalibration
 */
export async function POST(request: NextRequest) {
  try {
    // Verify this is an internal request
    const authHeader = request.headers.get('authorization')
    const internalToken = process.env.INTERNAL_API_TOKEN
    
    if (internalToken && authHeader !== `Bearer ${internalToken}`) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const requestBody = await request.json()
    
    // Validate input
    const validationResult = batchRequestSchema.safeParse(requestBody)
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: 'Invalid input', 
          details: validationResult.error.issues 
        },
        { status: 400 }
      )
    }

    const { questionIds, maxQuestions } = validationResult.data

    // Schedule the batch calibration job
    const jobId = scheduleBatchCalibration(questionIds, maxQuestions)

    console.log(`Scheduled batch calibration (job: ${jobId})`, {
      questionIds: questionIds?.length || 'auto-select',
      maxQuestions
    })

    return NextResponse.json({
      success: true,
      jobId,
      maxQuestions,
      questionCount: questionIds?.length || 'auto-select',
      message: 'Batch calibration job scheduled successfully'
    })

  } catch (error) {
    console.error('Error triggering batch calibration:', error)
    
    return NextResponse.json(
      { error: 'Failed to schedule batch calibration' },
      { status: 500 }
    )
  }
}

/**
 * Get calibration queue statistics
 */
export async function GET(request: NextRequest) {
  try {
    const stats = getCalibrationQueueStats()

    return NextResponse.json({
      queue: stats,
      timestamp: new Date().toISOString()
    })

  } catch (error) {
    console.error('Error getting queue stats:', error)
    
    return NextResponse.json(
      { error: 'Failed to get queue statistics' },
      { status: 500 }
    )
  }
}