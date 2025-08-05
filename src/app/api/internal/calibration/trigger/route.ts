import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { scheduleQuestionCalibration } from '@/lib/background-jobs'

// Input validation schema
const triggerRequestSchema = z.object({
  questionId: z.string().min(1),
  priority: z.enum(['low', 'medium', 'high']).optional().default('medium')
})

/**
 * Internal API endpoint for triggering question recalibration
 * Called by the adaptive service when a question reaches recalibration threshold
 */
export async function POST(request: NextRequest) {
  try {
    // Verify this is an internal request (basic security)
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
    const validationResult = triggerRequestSchema.safeParse(requestBody)
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: 'Invalid input', 
          details: validationResult.error.issues 
        },
        { status: 400 }
      )
    }

    const { questionId, priority } = validationResult.data

    // Schedule the calibration job
    const jobId = scheduleQuestionCalibration(questionId, priority)

    console.log(`Scheduled calibration for question ${questionId} (job: ${jobId})`)

    return NextResponse.json({
      success: true,
      jobId,
      questionId,
      priority,
      message: 'Calibration job scheduled successfully'
    })

  } catch (error) {
    console.error('Error triggering calibration:', error)
    
    return NextResponse.json(
      { error: 'Failed to schedule calibration' },
      { status: 500 }
    )
  }
}

/**
 * Get calibration job status
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const jobId = searchParams.get('jobId')

    if (!jobId) {
      return NextResponse.json(
        { error: 'Missing jobId parameter' },
        { status: 400 }
      )
    }

    const { getCalibrationJobStatus } = await import('@/lib/background-jobs')
    const job = getCalibrationJobStatus(jobId)

    if (!job) {
      return NextResponse.json(
        { error: 'Job not found' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      job: {
        id: job.id,
        type: job.type,
        priority: job.priority,
        createdAt: job.createdAt,
        startedAt: job.startedAt,
        completedAt: job.completedAt,
        retryCount: job.retryCount,
        maxRetries: job.maxRetries,
        result: job.result
      }
    })

  } catch (error) {
    console.error('Error getting job status:', error)
    
    return NextResponse.json(
      { error: 'Failed to get job status' },
      { status: 500 }
    )
  }
}