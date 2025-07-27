import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

// Validation schema
const startGuestSessionSchema = z.object({
  categoryId: z.string().min(1, 'Category ID is required'),
  sessionType: z.enum(['FLASHCARD', 'TIMED', 'ADAPTIVE']),
  configuration: z.object({
    questionCount: z.number().min(1).max(100),
    questionTypes: z.array(z.string()).min(1, 'At least one question type is required'),
    difficulties: z.array(z.string()).min(1, 'At least one difficulty is required'),
    randomizeQuestions: z.boolean().default(true),
    showExplanations: z.boolean().default(true),
    timeLimit: z.number().optional(),
  }),
})

export async function POST(request: NextRequest) {
  try {
    // Parse and validate request body
    const body = await request.json()
    const validationResult = startGuestSessionSchema.safeParse(body)
    
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: 'Validation failed', 
          message: 'Invalid request data',
          details: validationResult.error.issues
        },
        { status: 400 }
      )
    }

    const { categoryId, sessionType, configuration } = validationResult.data

    // Generate a unique session ID for the guest using timestamp and random string
    const timestamp = Date.now()
    const randomStr = Math.random().toString(36).substring(2, 15)
    const sessionId = `guest_${timestamp}_${randomStr}`
    const startedAt = new Date()

    // Return success response with session details
    // Guest sessions are stored client-side, so we just return the necessary data
    return NextResponse.json({
      success: true,
      sessionId,
      startedAt,
      message: 'Guest practice session started successfully',
      isGuest: true,
      configuration
    })

  } catch (error) {
    console.error('Error starting guest practice session:', error)
    
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: 'An unexpected error occurred while starting the practice session'
      },
      { status: 500 }
    )
  }
}