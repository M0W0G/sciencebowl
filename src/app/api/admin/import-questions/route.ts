import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { prisma } from '@/lib/prisma'
import { importScienceBowlQuestions } from '@/../scripts/import-questions'

export async function POST(request: NextRequest) {
  try {
    // Check authentication and admin role
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    
    // Get user from database to check role
    const user = await prisma.user.findUnique({
      where: { auth0Sub: session.user.sub },
      select: { role: true }
    })
    
    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    }
    
    const body = await request.json()
    const { sourcePath, overwrite = false } = body
    
    if (!sourcePath) {
      return NextResponse.json({ 
        error: 'Source path is required' 
      }, { status: 400 })
    }
    
    // Check if questions already exist
    if (!overwrite) {
      const existingQuestions = await prisma.question.count()
      if (existingQuestions > 0) {
        return NextResponse.json({
          error: 'Questions already exist in database. Set overwrite=true to replace them.',
          existingCount: existingQuestions
        }, { status: 409 })
      }
    }
    
    // Clear existing questions if overwrite is true
    if (overwrite) {
      console.log('🗑️  Clearing existing questions...')
      await prisma.answerAttempt.deleteMany({})
      await prisma.question.deleteMany({})
    }
    
    // Import questions
    console.log(`📥 Starting import from: ${sourcePath}`)
    const stats = await importScienceBowlQuestions(sourcePath)
    
    return NextResponse.json({
      success: true,
      message: 'Questions imported successfully',
      stats
    })
    
  } catch (error) {
    console.error('Import error:', error)
    return NextResponse.json({
      error: 'Failed to import questions',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}