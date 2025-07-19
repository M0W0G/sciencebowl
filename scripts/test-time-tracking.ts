import { prisma } from '../src/lib/prisma'

async function testTimeTracking() {
  console.log('🕐 TESTING TIME TRACKING ISSUE\n')
  
  try {
    // Find all completed sessions to analyze
    const sessions = await prisma.practiceSession.findMany({
      where: { status: 'COMPLETED' },
      orderBy: { completedAt: 'desc' },
      take: 10
    })
    
    if (sessions.length === 0) {
      console.log('❌ No completed sessions found')
      return
    }
    
    console.log(`Found ${sessions.length} completed sessions to analyze:\n`)
    
    let problematicSessions = 0
    
    for (const session of sessions) {
      // Calculate actual elapsed time from database timestamps
      const actualElapsed = session.completedAt 
        ? Math.floor((session.completedAt.getTime() - session.startedAt.getTime()) / 1000)
        : Math.floor((Date.now() - session.startedAt.getTime()) / 1000)
        
      const discrepancy = actualElapsed - session.timeSpent
      
      console.log(`📋 Session: ${session.id}`)
      console.log(`   Started: ${session.startedAt.toLocaleTimeString()}`)
      console.log(`   Completed: ${session.completedAt?.toLocaleTimeString()}`)
      console.log(`   Actual Elapsed: ${actualElapsed}s (${Math.floor(actualElapsed/60)}m ${actualElapsed%60}s)`)
      console.log(`   Time (DB): ${session.timeSpent}s`)
      console.log(`   Discrepancy: ${discrepancy}s`)
      
      if (Math.abs(discrepancy) > 30) {
        console.log(`   🚨 LARGE DISCREPANCY DETECTED!`)
        problematicSessions++
      } else if (Math.abs(discrepancy) > 10) {
        console.log(`   ⚠️ Moderate discrepancy`)
        problematicSessions++
      } else {
        console.log(`   ✅ Looks good`)
      }
      console.log('')
    }
    
    if (problematicSessions > 0) {
      console.log(`🚨 FOUND ${problematicSessions} SESSIONS WITH TIME TRACKING ISSUES`)
      console.log('')
      console.log('💡 ROOT CAUSE:')
      console.log('Frontend timer (session.startTime) is set when questions are loaded,')
      console.log('which is AFTER the database session is created (session.startedAt).')
      console.log('This creates a timing gap that gets stored as the wrong duration.')
      console.log('')
      console.log('💡 SOLUTION:')
      console.log('Use session.startedAt from database instead of Date.now() for frontend timer')
    } else {
      console.log('✅ All sessions have reasonable time tracking')
    }
    
  } catch (error) {
    console.error('Error testing time tracking:', error)
  } finally {
    await prisma.$disconnect()
  }
}

testTimeTracking()