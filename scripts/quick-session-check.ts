import { prisma } from '../src/lib/prisma'

async function quickCheck() {
  try {
    console.log('🔍 Checking database connection and session data...\n')
    
    const totalSessions = await prisma.practiceSession.count()
    console.log(`Total sessions in database: ${totalSessions}`)
    
    if (totalSessions === 0) {
      console.log('❌ No sessions found in database')
      console.log('   This is likely why the analysis script produced no output')
      console.log('   You may need to run the app and create some practice sessions first')
      return
    }
    
    const statusCounts = await Promise.all([
      prisma.practiceSession.count({ where: { status: 'ACTIVE' } }),
      prisma.practiceSession.count({ where: { status: 'COMPLETED' } }),
      prisma.practiceSession.count({ where: { status: 'ABANDONED' } })
    ])
    
    console.log(`\nSession breakdown:`)
    console.log(`  ACTIVE: ${statusCounts[0]}`)
    console.log(`  COMPLETED: ${statusCounts[1]}`)
    console.log(`  ABANDONED: ${statusCounts[2]}`)
    
    if (statusCounts[1] > 0) {
      const oldestCompleted = await prisma.practiceSession.findFirst({
        where: { status: 'COMPLETED', completedAt: { not: null } },
        orderBy: { completedAt: 'asc' },
        select: { completedAt: true }
      })
      
      const newestCompleted = await prisma.practiceSession.findFirst({
        where: { status: 'COMPLETED', completedAt: { not: null } },
        orderBy: { completedAt: 'desc' },
        select: { completedAt: true }
      })
      
      console.log(`\nCompleted session age range:`)
      console.log(`  Oldest: ${oldestCompleted?.completedAt?.toLocaleDateString() || 'N/A'}`)
      console.log(`  Newest: ${newestCompleted?.completedAt?.toLocaleDateString() || 'N/A'}`)
    }
    
  } catch (error) {
    console.error('❌ Database error:', error)
    if (error instanceof Error && error.message.includes('ECONNREFUSED')) {
      console.log('\n💡 Tip: Make sure your database is running')
      console.log('   Check your DATABASE_URL in .env.local')
    }
  } finally {
    await prisma.$disconnect()
  }
}

quickCheck()