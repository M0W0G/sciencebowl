import { prisma } from '../src/lib/prisma'

async function debugUserAnalytics() {
  console.log('🔍 DEBUGGING USER ANALYTICS\n')
  
  try {
    // Find the user
    const user = await prisma.user.findFirst({
      where: { email: 'bjcarr@ad.unc.edu' }
    })
    
    if (!user) {
      console.log('❌ User not found')
      return
    }
    
    console.log(`📋 User: ${user.email} (${user.id})\n`)
    
    // Get completed sessions
    const sessions = await prisma.practiceSession.findMany({
      where: {
        userId: user.id,
        status: 'COMPLETED'
      },
      select: {
        id: true,
        questionsCount: true,
        correctAnswers: true,
        timeSpent: true,
        completedAt: true,
        startedAt: true
      },
      orderBy: { completedAt: 'desc' }
    })
    
    console.log(`📊 COMPLETED SESSIONS (${sessions.length}):\n`)
    
    let totalTimeSpent = 0
    let totalQuestions = 0
    let totalCorrect = 0
    
    sessions.forEach((session, index) => {
      const actualElapsed = session.completedAt 
        ? Math.floor((session.completedAt.getTime() - session.startedAt.getTime()) / 1000)
        : 0
      
      console.log(`Session ${index + 1}: ${session.id}`)
      console.log(`  Questions: ${session.questionsCount}`)
      console.log(`  Correct: ${session.correctAnswers}`)
      console.log(`  Time (DB): ${session.timeSpent}s`)
      console.log(`  Actual Elapsed: ${actualElapsed}s`)
      console.log(`  Started: ${session.startedAt.toLocaleTimeString()}`)
      console.log(`  Completed: ${session.completedAt?.toLocaleTimeString()}`)
      console.log('')
      
      totalTimeSpent += session.timeSpent
      totalQuestions += session.questionsCount
      totalCorrect += session.correctAnswers
    })
    
    console.log(`🧮 CALCULATED TOTALS:`)
    console.log(`Total Questions: ${totalQuestions}`)
    console.log(`Total Correct: ${totalCorrect}`)
    console.log(`Total Time Spent: ${totalTimeSpent}s (${Math.floor(totalTimeSpent / 60)}m ${totalTimeSpent % 60}s)`)
    console.log(`Total Sessions: ${sessions.length}`)
    console.log(`Average Time per Session: ${Math.floor(totalTimeSpent / sessions.length)}s`)
    console.log('')
    
    // Get user analytics from database
    const userAnalytics = await prisma.userAnalytics.findUnique({
      where: { userId: user.id }
    })
    
    if (userAnalytics) {
      console.log(`💾 STORED USER ANALYTICS:`)
      console.log(`Total Questions: ${userAnalytics.totalQuestions}`)
      console.log(`Total Correct: ${userAnalytics.totalCorrect}`)
      console.log(`Total Time Spent: ${userAnalytics.totalTimeSpent}s (${Math.floor(userAnalytics.totalTimeSpent / 60)}m ${userAnalytics.totalTimeSpent % 60}s)`)
      console.log(`Total Sessions: ${userAnalytics.totalSessions}`)
      console.log(`Average Session Length: ${userAnalytics.averageSessionLength} minutes`)
      console.log(`Average Accuracy: ${userAnalytics.averageAccuracy}%`)
      console.log('')
      
      // Check for discrepancies
      if (userAnalytics.totalTimeSpent !== totalTimeSpent) {
        console.log(`🚨 TIME DISCREPANCY DETECTED!`)
        console.log(`Calculated: ${totalTimeSpent}s`)
        console.log(`Stored: ${userAnalytics.totalTimeSpent}s`)
        console.log(`Difference: ${userAnalytics.totalTimeSpent - totalTimeSpent}s`)
      } else {
        console.log(`✅ Stored analytics match calculated values`)
      }
    } else {
      console.log(`❌ No user analytics found in database`)
    }
    
  } catch (error) {
    console.error('Error debugging user analytics:', error)
  } finally {
    await prisma.$disconnect()
  }
}

debugUserAnalytics()