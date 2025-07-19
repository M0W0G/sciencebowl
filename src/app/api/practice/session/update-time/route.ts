import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'

// Validation schema
const updateTimeSchema = z.object({
  sessionId: z.string().min(1, 'Session ID is required'),
  currentTimeSpent: z.number().min(0, 'Time spent must be non-negative'),
})

export async function POST(request: NextRequest) {
  try {
    // Get user session
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to update session time' },
        { status: 401 }
      )
    }

    // Get user from database
    const user = await prisma.user.findUnique({
      where: { auth0Sub: session.user.sub },
      select: { id: true }
    })

    if (!user) {
      return NextResponse.json(
        { error: 'User not found', message: 'User account not found in database' },
        { status: 404 }
      )
    }

    // Parse and validate request body (handle both JSON and sendBeacon form data)
    let body
    const contentType = request.headers.get('content-type')
    
    if (contentType?.includes('application/json')) {
      body = await request.json()
    } else {
      // Handle sendBeacon data (sent as text)
      const text = await request.text()
      try {
        body = JSON.parse(text)
      } catch (error) {
        return NextResponse.json(
          { error: 'Invalid request format', message: 'Could not parse request data' },
          { status: 400 }
        )
      }
    }
    
    const validationResult = updateTimeSchema.safeParse(body)
    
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

    const { sessionId, currentTimeSpent } = validationResult.data

    // Validate session exists and belongs to user
    const existingSession = await prisma.practiceSession.findUnique({
      where: { id: sessionId },
      select: { 
        id: true,
        userId: true,
        status: true,
        startedAt: true,
        timeSpent: true
      }
    })

    if (!existingSession) {
      return NextResponse.json(
        { error: 'Session not found', message: 'Practice session not found' },
        { status: 404 }
      )
    }

    if (existingSession.userId !== user.id) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Session does not belong to the current user' },
        { status: 403 }
      )
    }

    if (existingSession.status !== 'ACTIVE') {
      return NextResponse.json(
        { 
          error: 'Session not active',
          message: `Session is ${existingSession.status.toLowerCase()}`,
          sessionStatus: existingSession.status
        },
        { status: 409 }
      )
    }

    // Update session time spent
    await prisma.practiceSession.update({
      where: { id: sessionId },
      data: {
        timeSpent: Math.floor(currentTimeSpent / 1000), // Convert to seconds
        updatedAt: new Date()
      }
    })

    return NextResponse.json({
      success: true,
      message: 'Session time updated successfully',
      timeSpent: Math.floor(currentTimeSpent / 1000)
    })

  } catch (error) {
    console.error('Error updating session time:', error)
    
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: 'An unexpected error occurred while updating session time'
      },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    // Get user session
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to view session time' },
        { status: 401 }
      )
    }

    // Get user from database
    const user = await prisma.user.findUnique({
      where: { auth0Sub: session.user.sub },
      select: { id: true }
    })

    if (!user) {
      return NextResponse.json(
        { error: 'User not found', message: 'User account not found in database' },
        { status: 404 }
      )
    }

    // Get sessionId from query params
    const { searchParams } = new URL(request.url)
    const sessionId = searchParams.get('sessionId')

    if (!sessionId) {
      return NextResponse.json(
        { error: 'Session ID required', message: 'Session ID is required as a query parameter' },
        { status: 400 }
      )
    }

    // Get session time data
    const sessionData = await prisma.practiceSession.findUnique({
      where: { id: sessionId },
      select: {
        id: true,
        userId: true,
        startedAt: true,
        timeSpent: true,
        status: true,
        questionsCount: true,
        correctAnswers: true
      }
    })

    if (!sessionData) {
      return NextResponse.json(
        { error: 'Session not found', message: 'Practice session not found' },
        { status: 404 }
      )
    }

    if (sessionData.userId !== user.id) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Session does not belong to the current user' },
        { status: 403 }
      )
    }

    // Calculate current elapsed time if session is active
    let currentElapsedTime = sessionData.timeSpent
    if (sessionData.status === 'ACTIVE') {
      currentElapsedTime = Math.floor((Date.now() - sessionData.startedAt.getTime()) / 1000)
    }

    return NextResponse.json({
      success: true,
      sessionTime: {
        sessionId: sessionData.id,
        startedAt: sessionData.startedAt,
        timeSpent: sessionData.timeSpent,
        currentElapsedTime: currentElapsedTime,
        status: sessionData.status,
        questionsCount: sessionData.questionsCount,
        correctAnswers: sessionData.correctAnswers,
        averageTimePerQuestion: sessionData.questionsCount > 0 
          ? currentElapsedTime / sessionData.questionsCount 
          : 0
      },
      message: 'Session time data retrieved successfully'
    })

  } catch (error) {
    console.error('Error retrieving session time:', error)
    
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: 'An unexpected error occurred while retrieving session time'
      },
      { status: 500 }
    )
  }
}