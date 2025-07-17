import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET() {
  try {
    // Test database connection
    const result = await prisma.$queryRaw`SELECT 1 as test`
    
    // Get basic stats
    const userCount = await prisma.user.count()
    const categoryCount = await prisma.category.count()
    const questionCount = await prisma.question.count()
    
    return NextResponse.json({
      status: 'Database connection successful',
      stats: {
        users: userCount,
        categories: categoryCount,
        questions: questionCount
      },
      connection: result
    })
  } catch (error) {
    console.error('Database connection error:', error)
    return NextResponse.json({
      status: 'Database connection failed',
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}