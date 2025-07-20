import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { prisma } from '@/lib/prisma'

export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to view statistics' },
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

    const { searchParams } = new URL(request.url)
    const categoryId = searchParams.get('categoryId')

    if (!categoryId) {
      return NextResponse.json(
        { error: 'Missing categoryId', message: 'Category ID is required' },
        { status: 400 }
      )
    }

    // Get category analytics for the specific category
    const categoryAnalytics = await prisma.categoryAnalytics.findUnique({
      where: { 
        userId_categoryId: { 
          userId: user.id, 
          categoryId 
        } 
      },
      select: {
        questionsAnswered: true,
        correctAnswers: true,
        accuracy: true,
        timeSpent: true,
        lastPracticed: true
      }
    })

    // Get completed sessions count for this category
    const completedSessions = await prisma.practiceSession.count({
      where: {
        userId: user.id,
        categoryId,
        status: 'COMPLETED'
      }
    })

    // Calculate stats
    const stats = {
      questionsAnswered: categoryAnalytics?.questionsAnswered || 0,
      correctAnswers: categoryAnalytics?.correctAnswers || 0,
      accuracy: categoryAnalytics?.accuracy || 0,
      timeSpent: categoryAnalytics?.timeSpent || 0,
      completedSessions,
      lastPracticed: categoryAnalytics?.lastPracticed
    }

    return NextResponse.json({
      success: true,
      stats,
      message: 'Category statistics retrieved successfully'
    })

  } catch (error) {
    console.error('Error fetching category statistics:', error)
    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to fetch category statistics' },
      { status: 500 }
    )
  }
}