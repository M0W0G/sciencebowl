import { prisma } from '../src/lib/prisma'

async function debugSessions() {
  console.log('🔍 Debugging session state...\n')
  
  try {
    // Get all sessions
    const sessions = await prisma.practiceSession.findMany({
      include: {
        user: {
          select: { email: true, name: true }
        },
        category: {
          select: { name: true }
        },
        answerAttempts: {
          select: { id: true, isCorrect: true, attemptedAt: true }
        }
      },
      orderBy: {
        createdAt: 'desc'
      },
      take: 10
    })

    console.log(`Found ${sessions.length} recent sessions:\n`)

    sessions.forEach((session, index) => {
      console.log(`📋 Session ${index + 1}:`)
      console.log(`   ID: ${session.id}`)
      console.log(`   User: ${session.user.email} (${session.user.name})`)
      console.log(`   Category: ${session.category.name}`)
      console.log(`   Status: ${session.status}`)
      console.log(`   Started: ${session.startedAt}`)
      console.log(`   Completed: ${session.completedAt || 'Not completed'}`)
      console.log(`   Questions: ${session.questionsCount}`)
      console.log(`   Correct: ${session.correctAnswers}`)
      console.log(`   Time Spent: ${session.timeSpent}s`)
      console.log(`   Attempts: ${session.answerAttempts.length}`)
      console.log(`   Session Type: ${session.sessionType}`)
      console.log(`   Configuration: ${JSON.stringify(session.configuration, null, 2)}`)
      console.log('   ---')
    })

    // Check for any ACTIVE sessions
    const activeSessions = sessions.filter(s => s.status === 'ACTIVE')
    console.log(`\n⚠️  Found ${activeSessions.length} ACTIVE sessions`)
    
    if (activeSessions.length > 0) {
      console.log('Active sessions details:')
      activeSessions.forEach(session => {
        console.log(`   - ${session.user.email}: ${session.category.name} (${session.questionsCount} questions)`)
        console.log(`     Started: ${session.startedAt}`)
        console.log(`     Last updated: ${session.updatedAt}`)
        console.log(`     Time since start: ${Math.floor((Date.now() - session.startedAt.getTime()) / (1000 * 60))} minutes`)
      })
    }

    // Check for sessions that might be stuck
    const twoHoursAgo = new Date()
    twoHoursAgo.setHours(twoHoursAgo.getHours() - 2)
    
    const stuckSessions = await prisma.practiceSession.findMany({
      where: {
        status: 'ACTIVE',
        createdAt: {
          lt: twoHoursAgo
        }
      },
      include: {
        user: { select: { email: true } },
        category: { select: { name: true } }
      }
    })

    console.log(`\n🔴 Found ${stuckSessions.length} sessions older than 2 hours that are still ACTIVE`)
    stuckSessions.forEach(session => {
      console.log(`   - ${session.user.email}: ${session.category.name}`)
      console.log(`     Started: ${session.startedAt}`)
      console.log(`     Age: ${Math.floor((Date.now() - session.startedAt.getTime()) / (1000 * 60 * 60))} hours`)
    })

  } catch (error) {
    console.error('Error debugging sessions:', error)
  } finally {
    await prisma.$disconnect()
  }
}

debugSessions()