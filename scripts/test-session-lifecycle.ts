import { prisma } from '../src/lib/prisma'

async function testSessionLifecycle() {
  console.log('🧪 TESTING SESSION LIFECYCLE\n')
  
  try {
    // Get a test user
    const user = await prisma.user.findFirst({
      where: { email: 'bjcarr@ad.unc.edu' }
    })
    
    if (!user) {
      console.log('❌ Test user not found!')
      return
    }
    
    console.log(`✅ Found test user: ${user.email} (${user.id})\n`)
    
    // 1. Check current session state
    console.log('📊 CURRENT SESSION STATE:')
    const activeSessions = await prisma.practiceSession.findMany({
      where: {
        userId: user.id,
        status: 'ACTIVE'
      },
      include: {
        category: { select: { name: true } }
      }
    })
    
    console.log(`Active sessions: ${activeSessions.length}`)
    activeSessions.forEach(s => {
      console.log(`  - ${s.id}: ${s.category.name} (${s.questionsCount} questions)`)
    })
    console.log('')
    
    // 2. Check recent sessions
    console.log('📋 RECENT SESSIONS:')
    const recentSessions = await prisma.practiceSession.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: {
        category: { select: { name: true } }
      }
    })
    
    recentSessions.forEach(s => {
      const age = Math.floor((Date.now() - s.createdAt.getTime()) / (1000 * 60))
      console.log(`  - ${s.status}: ${s.category.name} (${age}m ago, ${s.timeSpent}s spent)`)
    })
    console.log('')
    
    // 3. Check for timing issues
    console.log('⏰ TIMING ANALYSIS:')
    const sessionsWithTimeIssues = recentSessions.filter(s => {
      if (s.status === 'COMPLETED' || s.status === 'ABANDONED') {
        const actualElapsed = Math.floor((s.completedAt!.getTime() - s.startedAt.getTime()) / 1000)
        const discrepancy = Math.abs(actualElapsed - s.timeSpent)
        return discrepancy > 60 // More than 1 minute discrepancy
      }
      return false
    })
    
    if (sessionsWithTimeIssues.length > 0) {
      console.log(`❌ Found ${sessionsWithTimeIssues.length} sessions with time tracking issues:`)
      sessionsWithTimeIssues.forEach(s => {
        const actualElapsed = Math.floor((s.completedAt!.getTime() - s.startedAt.getTime()) / 1000)
        console.log(`  - ${s.id}: Recorded ${s.timeSpent}s, Actual ${actualElapsed}s`)
      })
    } else {
      console.log(`✅ No time tracking issues found`)
    }
    console.log('')
    
    // 4. Check for race conditions
    console.log('🏁 RACE CONDITION CHECK:')
    const duplicateSessions = await prisma.practiceSession.groupBy({
      by: ['userId', 'categoryId', 'startedAt'],
      where: {
        userId: user.id,
        createdAt: {
          gte: new Date(Date.now() - 24 * 60 * 60 * 1000) // Last 24 hours
        }
      },
      _count: true,
      having: {
        startedAt: {
          _count: {
            gt: 1
          }
        }
      }
    })
    
    if (duplicateSessions.length > 0) {
      console.log(`❌ Found ${duplicateSessions.length} potential duplicate sessions`)
    } else {
      console.log(`✅ No duplicate sessions found`)
    }
    console.log('')
    
    // 5. API endpoint health check
    console.log('🌐 API ENDPOINT STATUS:')
    const endpoints = [
      '/api/practice/session/start',
      '/api/practice/session/complete',
      '/api/practice/session/update-time',
      '/api/practice/session/abandon',
      '/api/practice/session/resume',
      '/api/debug/session-status'
    ]
    
    console.log('Note: These endpoints require authentication to test properly')
    endpoints.forEach(endpoint => {
      console.log(`  - ${endpoint}: Requires auth`)
    })
    
  } catch (error) {
    console.error('Error in session lifecycle test:', error)
  } finally {
    await prisma.$disconnect()
  }
}

testSessionLifecycle()