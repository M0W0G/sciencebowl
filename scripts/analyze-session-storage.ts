import { prisma } from '../src/lib/prisma'

interface SessionStats {
  total: number
  active: number
  completed: number
  abandoned: number
}

interface AgeDistribution {
  last24Hours: number
  last7Days: number
  last30Days: number
  last90Days: number
  older: number
}

interface StorageImpact {
  totalSessions: number
  totalAnswerAttempts: number
  totalFeedbackLogs: number
  estimatedSizeKB: number
}

async function analyzeSessionStorage() {
  console.log('📊 Analyzing Session Storage and Cleanup Requirements\n')
  console.log('='.repeat(60))
  
  try {
    // 1. Get total sessions by status
    console.log('1️⃣  SESSION COUNT BY STATUS\n')
    
    const sessionStats: SessionStats = {
      total: await prisma.practiceSession.count(),
      active: await prisma.practiceSession.count({ where: { status: 'ACTIVE' } }),
      completed: await prisma.practiceSession.count({ where: { status: 'COMPLETED' } }),
      abandoned: await prisma.practiceSession.count({ where: { status: 'ABANDONED' } })
    }
    
    console.log(`   Total Sessions:     ${sessionStats.total.toLocaleString()}`)
    console.log(`   Active Sessions:    ${sessionStats.active.toLocaleString()} (${((sessionStats.active / sessionStats.total) * 100).toFixed(1)}%)`)
    console.log(`   Completed Sessions: ${sessionStats.completed.toLocaleString()} (${((sessionStats.completed / sessionStats.total) * 100).toFixed(1)}%)`)
    console.log(`   Abandoned Sessions: ${sessionStats.abandoned.toLocaleString()} (${((sessionStats.abandoned / sessionStats.total) * 100).toFixed(1)}%)`)
    
    // 2. Age distribution of COMPLETED sessions
    console.log('\n' + '='.repeat(60))
    console.log('2️⃣  AGE DISTRIBUTION OF COMPLETED SESSIONS\n')
    
    const now = new Date()
    const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000)
    const last7Days = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
    const last90Days = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000)
    
    const completedAgeDistribution: AgeDistribution = {
      last24Hours: await prisma.practiceSession.count({
        where: { 
          status: 'COMPLETED',
          completedAt: { gte: last24Hours }
        }
      }),
      last7Days: await prisma.practiceSession.count({
        where: { 
          status: 'COMPLETED',
          completedAt: { gte: last7Days, lt: last24Hours }
        }
      }),
      last30Days: await prisma.practiceSession.count({
        where: { 
          status: 'COMPLETED',
          completedAt: { gte: last30Days, lt: last7Days }
        }
      }),
      last90Days: await prisma.practiceSession.count({
        where: { 
          status: 'COMPLETED',
          completedAt: { gte: last90Days, lt: last30Days }
        }
      }),
      older: await prisma.practiceSession.count({
        where: { 
          status: 'COMPLETED',
          completedAt: { lt: last90Days }
        }
      })
    }
    
    console.log(`   Last 24 hours:      ${completedAgeDistribution.last24Hours.toLocaleString()} sessions`)
    console.log(`   Last 7 days:        ${completedAgeDistribution.last7Days.toLocaleString()} sessions`)
    console.log(`   Last 30 days:       ${completedAgeDistribution.last30Days.toLocaleString()} sessions`)
    console.log(`   Last 90 days:       ${completedAgeDistribution.last90Days.toLocaleString()} sessions`)
    console.log(`   Older than 90 days: ${completedAgeDistribution.older.toLocaleString()} sessions`)
    
    // Show percentage breakdown
    if (sessionStats.completed > 0) {
      console.log('\n   Percentage breakdown of completed sessions:')
      console.log(`   📅 Recent (< 7 days):   ${(((completedAgeDistribution.last24Hours + completedAgeDistribution.last7Days) / sessionStats.completed) * 100).toFixed(1)}%`)
      console.log(`   📅 Medium (7-30 days):   ${((completedAgeDistribution.last30Days / sessionStats.completed) * 100).toFixed(1)}%`)
      console.log(`   📅 Old (30-90 days):     ${((completedAgeDistribution.last90Days / sessionStats.completed) * 100).toFixed(1)}%`)
      console.log(`   📅 Very old (> 90 days): ${((completedAgeDistribution.older / sessionStats.completed) * 100).toFixed(1)}%`)
    }
    
    // 3. Storage impact analysis
    console.log('\n' + '='.repeat(60))
    console.log('3️⃣  STORAGE IMPACT ANALYSIS\n')
    
    const storageImpact: StorageImpact = {
      totalSessions: sessionStats.total,
      totalAnswerAttempts: await prisma.answerAttempt.count(),
      totalFeedbackLogs: await prisma.feedbackLog.count(),
      estimatedSizeKB: 0
    }
    
    // Estimate storage size (rough calculation)
    // Session: ~500 bytes, AnswerAttempt: ~200 bytes, FeedbackLog: ~1KB
    const sessionSizeBytes = storageImpact.totalSessions * 500
    const attemptSizeBytes = storageImpact.totalAnswerAttempts * 200
    const feedbackSizeBytes = storageImpact.totalFeedbackLogs * 1024
    storageImpact.estimatedSizeKB = Math.round((sessionSizeBytes + attemptSizeBytes + feedbackSizeBytes) / 1024)
    
    console.log(`   Total Sessions:        ${storageImpact.totalSessions.toLocaleString()}`)
    console.log(`   Total Answer Attempts: ${storageImpact.totalAnswerAttempts.toLocaleString()}`)
    console.log(`   Total Feedback Logs:   ${storageImpact.totalFeedbackLogs.toLocaleString()}`)
    console.log(`   Estimated Total Size:  ${storageImpact.estimatedSizeKB.toLocaleString()} KB (${(storageImpact.estimatedSizeKB / 1024).toFixed(1)} MB)`)
    
    // Get storage breakdown by session status
    const completedSessions = await prisma.practiceSession.findMany({
      where: { status: 'COMPLETED' },
      include: {
        answerAttempts: { include: { feedbackLogs: true } }
      }
    })
    
    let completedAttemptsCount = 0
    let completedFeedbackCount = 0
    completedSessions.forEach(session => {
      completedAttemptsCount += session.answerAttempts.length
      session.answerAttempts.forEach(attempt => {
        completedFeedbackCount += attempt.feedbackLogs.length
      })
    })
    
    const completedStorageKB = Math.round(
      (sessionStats.completed * 500 + completedAttemptsCount * 200 + completedFeedbackCount * 1024) / 1024
    )
    
    console.log(`\n   Storage breakdown:`)
    console.log(`   📊 Completed sessions: ${completedStorageKB.toLocaleString()} KB (${(completedStorageKB / storageImpact.estimatedSizeKB * 100).toFixed(1)}% of total)`)
    console.log(`      - Sessions: ${sessionStats.completed.toLocaleString()}`)
    console.log(`      - Attempts: ${completedAttemptsCount.toLocaleString()}`)
    console.log(`      - Feedback: ${completedFeedbackCount.toLocaleString()}`)
    
    // 4. Cleanup recommendations
    console.log('\n' + '='.repeat(60))
    console.log('4️⃣  CLEANUP POLICY RECOMMENDATIONS\n')
    
    const oldCompletedSessions = completedAgeDistribution.last90Days + completedAgeDistribution.older
    const oldSessionsPercentage = sessionStats.completed > 0 ? (oldCompletedSessions / sessionStats.completed) * 100 : 0
    
    // Find oldest completed session
    const oldestCompleted = await prisma.practiceSession.findFirst({
      where: { status: 'COMPLETED', completedAt: { not: null } },
      orderBy: { completedAt: 'asc' },
      select: { completedAt: true }
    })
    
    const oldestDate = oldestCompleted?.completedAt
    const daysSinceOldest = oldestDate ? Math.floor((now.getTime() - oldestDate.getTime()) / (1000 * 60 * 60 * 24)) : 0
    
    console.log(`   📈 Data accumulation analysis:`)
    console.log(`      - Oldest completed session: ${oldestDate ? oldestDate.toLocaleDateString() : 'N/A'} (${daysSinceOldest} days ago)`)
    console.log(`      - Sessions older than 30 days: ${oldCompletedSessions.toLocaleString()} (${oldSessionsPercentage.toFixed(1)}%)`)
    console.log(`      - Storage used by old sessions: ~${Math.round(completedStorageKB * (oldSessionsPercentage / 100)).toLocaleString()} KB`)
    
    console.log(`\n   🎯 Cleanup recommendations:`)
    
    if (oldSessionsPercentage > 50) {
      console.log(`   ⚠️  HIGH PRIORITY: ${oldSessionsPercentage.toFixed(1)}% of completed sessions are older than 30 days`)
      console.log(`      - Consider implementing automated cleanup for sessions older than 90 days`)
      console.log(`      - Potential space savings: ~${Math.round(completedStorageKB * (completedAgeDistribution.older / sessionStats.completed)).toLocaleString()} KB`)
    } else if (oldSessionsPercentage > 25) {
      console.log(`   ⚡ MEDIUM PRIORITY: ${oldSessionsPercentage.toFixed(1)}% of completed sessions are older than 30 days`)
      console.log(`      - Consider cleanup policy for sessions older than 180 days`)
    } else if (oldSessionsPercentage > 10) {
      console.log(`   ✅ LOW PRIORITY: ${oldSessionsPercentage.toFixed(1)}% of completed sessions are older than 30 days`)
      console.log(`      - Current accumulation is manageable`)
      console.log(`      - Monitor growth and implement cleanup when > 25%`)
    } else {
      console.log(`   ✅ NO ACTION NEEDED: Only ${oldSessionsPercentage.toFixed(1)}% of sessions are old`)
      console.log(`      - Data accumulation is minimal`)
    }
    
    // Check for abandoned sessions that might need cleanup
    const oldAbandonedSessions = await prisma.practiceSession.count({
      where: {
        status: 'ABANDONED',
        createdAt: { lt: last30Days }
      }
    })
    
    if (oldAbandonedSessions > 0) {
      console.log(`\n   🗑️  Additional cleanup opportunities:`)
      console.log(`      - ${oldAbandonedSessions.toLocaleString()} abandoned sessions older than 30 days`)
      console.log(`      - These can likely be safely deleted as they represent incomplete interactions`)
    }
    
    // Active sessions analysis
    if (sessionStats.active > 0) {
      const staleActiveSessions = await prisma.practiceSession.count({
        where: {
          status: 'ACTIVE',
          updatedAt: { lt: last24Hours }
        }
      })
      
      if (staleActiveSessions > 0) {
        console.log(`\n   🔧 Session management issues:`)
        console.log(`      - ${staleActiveSessions.toLocaleString()} active sessions not updated in 24+ hours`)
        console.log(`      - These may be stuck and should be marked as ABANDONED`)
      }
    }
    
    console.log('\n' + '='.repeat(60))
    console.log('5️⃣  ANALYTICS USAGE ANALYSIS\n')
    
    console.log(`   🔍 How are completed sessions actually used?`)
    console.log(`      ✅ Real-time calculations: UserAnalytics & CategoryAnalytics tables`)
    console.log(`      ✅ Streak calculation: Queries completed sessions for dates`)
    console.log(`      ✅ Recent sessions display: Last 10 completed sessions`)
    console.log(`      ✅ Heatmap data: Queries sessions by date range`)
    console.log(`      ✅ Accuracy trends: Queries sessions for weekly analysis`)
    console.log(`\n   📊 What gets calculated live vs stored:`)
    console.log(`      STORED: Total questions/correct/time in UserAnalytics`)
    console.log(`      STORED: Category performance in CategoryAnalytics`)
    console.log(`      LIVE: Streak calculation (queries session dates)`)
    console.log(`      LIVE: Heatmap (queries sessions for date ranges)`)
    console.log(`      LIVE: Recent activity (last 10 sessions)`)
    console.log(`      LIVE: Trend analysis (weekly/monthly aggregation)`)
    
    console.log('\n' + '='.repeat(60))
    console.log('6️⃣  CLEANUP RECOMMENDATIONS\n')
    
    if (oldSessionsPercentage > 25) {
      console.log(`   ⚠️  SESSIONS ARE NEEDED for live analytics calculations!`)
      console.log(`      - Streak calculation requires session completion dates`)
      console.log(`      - Heatmap and trends query session data directly`)
      console.log(`      - Recent activity shows last 10 completed sessions`)
      console.log(`\n   🎯 CONSERVATIVE APPROACH recommended:`)
      console.log(`      - Keep completed sessions for 1 year (not 90 days)`)
      console.log(`      - Only delete abandoned sessions after 7 days`)
      console.log(`      - The analytics features depend on this historical data`)
    } else {
      console.log(`   ✅ Current data volume is manageable`)
      console.log(`   📈 Monitor growth and implement cleanup when storage becomes an issue`)
    }
    
    if (oldAbandonedSessions > 0) {
      console.log(`\n   🗑️  Safe cleanup opportunities:`)
      console.log(`      - ${oldAbandonedSessions.toLocaleString()} abandoned sessions (safe to delete)`)
      console.log(`      - Abandoned sessions aren't used in analytics`)
    }
    
    console.log('\n' + '='.repeat(60))
    console.log('✅ CONCLUSION: Completed sessions ARE actively used for live analytics!')
    console.log('   Deleting them would break: streaks, heatmaps, trends, and recent activity')
    console.log(`   Current storage: ${storageImpact.estimatedSizeKB.toLocaleString()} KB is likely manageable`)
    console.log('   Only cleanup abandoned sessions unless storage becomes critical')
    
  } catch (error) {
    console.error('❌ Error analyzing session storage:', error)
  } finally {
    await prisma.$disconnect()
  }
}

analyzeSessionStorage()