import { prisma } from '../src/lib/prisma'
import { AnalyticsService } from '../src/lib/analytics-service'

async function debugSessionCompletion() {
  console.log('🔍 DEBUGGING SESSION COMPLETION\n')
  
  try {
    // Find the active session
    const activeSession = await prisma.practiceSession.findFirst({
      where: { 
        status: 'ACTIVE'
      },
      include: {
        user: { select: { email: true } },
        category: { select: { name: true } },
        answerAttempts: { select: { id: true, isCorrect: true } }
      }
    })
    
    if (!activeSession) {
      console.log('❌ No active session found')
      return
    }
    
    console.log('📋 ACTIVE SESSION DETAILS:')
    console.log(`ID: ${activeSession.id}`)
    console.log(`User: ${activeSession.user.email}`)
    console.log(`Category: ${activeSession.category.name}`)
    console.log(`Status: ${activeSession.status}`)
    console.log(`Questions Count: ${activeSession.questionsCount}`)
    console.log(`Attempts: ${activeSession.answerAttempts.length}`)
    console.log(`Time Spent (DB): ${activeSession.timeSpent}s`)
    
    const actualElapsed = Math.floor((Date.now() - activeSession.startedAt.getTime()) / 1000)
    console.log(`Actual Elapsed: ${actualElapsed}s`)
    console.log('')
    
    // Test the completion flow
    console.log('🧪 TESTING COMPLETION FLOW:')
    console.log(`Attempting to complete session ${activeSession.id}...`)
    
    try {
      const result = await AnalyticsService.completeSession(
        activeSession.id,
        actualElapsed
      )
      
      console.log('✅ Completion successful:', {
        id: result.id,
        status: result.status,
        timeSpent: result.timeSpent,
        completedAt: result.completedAt
      })
      
      // Verify the session is actually completed
      const verifySession = await prisma.practiceSession.findUnique({
        where: { id: activeSession.id },
        select: { status: true, timeSpent: true, completedAt: true }
      })
      
      console.log('🔍 Verification check:', verifySession)
      
      if (verifySession?.status === 'COMPLETED') {
        console.log('✅ Session is properly marked as COMPLETED')
      } else {
        console.log('❌ Session is NOT marked as COMPLETED!')
      }
      
    } catch (error) {
      console.error('❌ Completion failed:', error)
      
      // Check if it was completed despite the error
      const checkSession = await prisma.practiceSession.findUnique({
        where: { id: activeSession.id },
        select: { status: true, timeSpent: true, completedAt: true }
      })
      
      console.log('🔍 Post-error check:', checkSession)
    }
    
  } catch (error) {
    console.error('Error in debug script:', error)
  } finally {
    await prisma.$disconnect()
  }
}

debugSessionCompletion()