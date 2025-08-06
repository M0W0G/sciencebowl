/**
 * Database Maintenance Script
 * Performs routine database maintenance tasks
 */

import { PrismaClient } from '@prisma/client'
import { execSync } from 'child_process'

const prisma = new PrismaClient()

interface MaintenanceStats {
  [key: string]: {
    before: number
    after: number
    cleaned: number
  }
}

export async function analyzeDatabase() {
  console.log('📊 Analyzing database...')
  console.log('========================')
  
  const stats = {
    users: await prisma.user.count(),
    questions: await prisma.question.count(),
    categories: await prisma.category.count(),
    sessions: await prisma.practiceSession.count(),
    attempts: await prisma.answerAttempt.count(),
    teams: await prisma.team.count(),
    assignments: await prisma.assignment.count()
  }
  
  // Get database size (PostgreSQL specific)
  try {
    const sizeResult = await prisma.$queryRaw<[{size: string}]>`
      SELECT pg_size_pretty(pg_database_size(current_database())) as size
    `
    console.log(`Database size: ${sizeResult[0]?.size || 'Unknown'}`)
  } catch (error) {
    console.log('Database size: Could not determine')
  }
  
  console.log('\n📈 Record counts:')
  Object.entries(stats).forEach(([table, count]) => {
    console.log(`  ${table.padEnd(12)}: ${count.toLocaleString()}`)
  })
  
  // Analyze table sizes
  try {
    const tableSizes = await prisma.$queryRaw<Array<{table_name: string, size: string, rows: number}>>`
      SELECT 
        schemaname||'.'||tablename as table_name,
        pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size,
        n_tup_ins as rows
      FROM pg_stat_user_tables 
      ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC
      LIMIT 10
    `
    
    console.log('\n💾 Largest tables:')
    tableSizes.forEach(table => {
      console.log(`  ${table.table_name.padEnd(20)}: ${table.size} (${table.rows.toLocaleString()} rows)`)
    })
  } catch (error) {
    console.log('Could not analyze table sizes')
  }
  
  return stats
}

export async function cleanOldData(dryRun = false) {
  console.log(`🧹 Cleaning old data ${dryRun ? '(DRY RUN)' : ''}...`)
  console.log('==========================================')
  
  const stats: MaintenanceStats = {}
  const cutoffDate = new Date()
  cutoffDate.setDate(cutoffDate.getDate() - 90) // 90 days old
  
  // Clean old abandoned sessions
  const oldSessions = await prisma.practiceSession.count({
    where: {
      status: 'ABANDONED',
      createdAt: { lt: cutoffDate }
    }
  })
  
  stats.abandonedSessions = {
    before: oldSessions,
    after: 0,
    cleaned: 0
  }
  
  if (oldSessions > 0) {
    console.log(`Found ${oldSessions} old abandoned sessions`)
    
    if (!dryRun) {
      // Delete answer attempts for these sessions first
      await prisma.answerAttempt.deleteMany({
        where: {
          session: {
            status: 'ABANDONED',
            createdAt: { lt: cutoffDate }
          }
        }
      })
      
      // Then delete the sessions
      const deleted = await prisma.practiceSession.deleteMany({
        where: {
          status: 'ABANDONED',
          createdAt: { lt: cutoffDate }
        }
      })
      
      stats.abandonedSessions.cleaned = deleted.count
      stats.abandonedSessions.after = 0
      console.log(`✅ Deleted ${deleted.count} old abandoned sessions`)
    }
  } else {
    console.log('✅ No old abandoned sessions to clean')
  }
  
  // Clean expired team invitations
  const expiredInvitations = await prisma.teamInvitation.count({
    where: {
      OR: [
        { status: 'EXPIRED' },
        { 
          status: 'PENDING',
          createdAt: { lt: cutoffDate }
        }
      ]
    }
  })
  
  stats.expiredInvitations = {
    before: expiredInvitations,
    after: 0,
    cleaned: 0
  }
  
  if (expiredInvitations > 0) {
    console.log(`Found ${expiredInvitations} expired team invitations`)
    
    if (!dryRun) {
      const deleted = await prisma.teamInvitation.deleteMany({
        where: {
          OR: [
            { status: 'EXPIRED' },
            { 
              status: 'PENDING',
              createdAt: { lt: cutoffDate }
            }
          ]
        }
      })
      
      stats.expiredInvitations.cleaned = deleted.count
      console.log(`✅ Deleted ${deleted.count} expired invitations`)
    }
  } else {
    console.log('✅ No expired invitations to clean')
  }
  
  // Clean orphaned difficulty records
  const orphanedDifficulties = await prisma.$queryRaw<[{count: bigint}]>`
    SELECT COUNT(*) as count
    FROM "QuestionDifficulty" qd
    LEFT JOIN "Question" q ON qd.question_id = q.id
    WHERE q.id IS NULL
  `
  
  const orphanCount = Number(orphanedDifficulties[0]?.count || 0)
  stats.orphanedDifficulties = {
    before: orphanCount,
    after: 0,
    cleaned: 0
  }
  
  if (orphanCount > 0) {
    console.log(`Found ${orphanCount} orphaned difficulty records`)
    
    if (!dryRun) {
      const deleted = await prisma.$executeRaw`
        DELETE FROM "QuestionDifficulty" 
        WHERE question_id NOT IN (SELECT id FROM "Question")
      `
      
      stats.orphanedDifficulties.cleaned = Number(deleted)
      console.log(`✅ Deleted ${deleted} orphaned difficulty records`)
    }
  } else {
    console.log('✅ No orphaned difficulty records to clean')
  }
  
  return stats
}

export async function updateStatistics() {
  console.log('📈 Updating database statistics...')
  
  try {
    // PostgreSQL: Update table statistics
    await prisma.$executeRaw`ANALYZE`
    console.log('✅ Updated table statistics')
  } catch (error) {
    console.warn('⚠️  Could not update statistics:', error)
  }
}

export async function vacuumDatabase() {
  console.log('🧽 Vacuuming database...')
  
  try {
    // Note: VACUUM cannot be run inside a transaction
    // This would need to be run as a separate connection
    console.log('⚠️  VACUUM must be run manually: VACUUM ANALYZE;')
  } catch (error) {
    console.warn('⚠️  Could not vacuum database:', error)
  }
}

export async function checkIndexUsage() {
  console.log('🔍 Checking index usage...')
  
  try {
    const indexStats = await prisma.$queryRaw<Array<{
      schemaname: string
      tablename: string
      indexname: string
      idx_scan: number
      idx_tup_read: number
      idx_tup_fetch: number
    }>>`
      SELECT 
        schemaname,
        tablename,
        indexname,
        idx_scan,
        idx_tup_read,
        idx_tup_fetch
      FROM pg_stat_user_indexes 
      WHERE idx_scan < 10
      ORDER BY idx_scan ASC, tablename
    `
    
    if (indexStats.length > 0) {
      console.log('\n📊 Potentially unused indexes (< 10 scans):')
      indexStats.forEach(idx => {
        console.log(`  ${idx.tablename}.${idx.indexname}: ${idx.idx_scan} scans`)
      })
    } else {
      console.log('✅ All indexes appear to be in use')
    }
  } catch (error) {
    console.warn('⚠️  Could not check index usage:', error)
  }
}

export async function checkDataIntegrity() {
  console.log('🔧 Checking data integrity...')
  
  // Check for questions without categories (categoryId is required, so this should always be 0)
  // const questionsWithoutCategory = await prisma.question.count({
  //   where: {
  //     categoryId: {
  //       equals: null
  //     }
  //   }
  // })
  
  // if (questionsWithoutCategory > 0) {
  //   console.log(`⚠️  Found ${questionsWithoutCategory} questions without categories`)
  // }
  
  // Check for answer attempts without sessions
  const attemptsWithoutSession = await prisma.answerAttempt.count({
    where: {
      session: null
    }
  })
  
  if (attemptsWithoutSession > 0) {
    console.log(`⚠️  Found ${attemptsWithoutSession} answer attempts without sessions`)
  }
  
  // Check for team members without teams (teamId is required, so this should always be 0)
  // const membersWithoutTeam = await prisma.teamMember.count({
  //   where: {
  //     team: null
  //   }
  // })
  
  // if (membersWithoutTeam > 0) {
  //   console.log(`⚠️  Found ${membersWithoutTeam} team members without teams`)
  // }
  
  const issues = attemptsWithoutSession // questionsWithoutCategory + membersWithoutTeam are always 0
  if (issues === 0) {
    console.log('✅ No data integrity issues found')
  }
  
  return {
    questionsWithoutCategory: 0, // Always 0 since categoryId is required
    attemptsWithoutSession,
    membersWithoutTeam: 0 // Always 0 since teamId is required
  }
}

export async function runFullMaintenance(dryRun = false) {
  console.log('🔧 Running full database maintenance...')
  console.log('=====================================')
  
  const startTime = Date.now()
  
  try {
    // 1. Analyze current state
    await analyzeDatabase()
    
    console.log('\n' + '='.repeat(40))
    
    // 2. Clean old data
    await cleanOldData(dryRun)
    
    console.log('\n' + '='.repeat(40))
    
    // 3. Check data integrity
    await checkDataIntegrity()
    
    console.log('\n' + '='.repeat(40))
    
    // 4. Update statistics
    if (!dryRun) {
      await updateStatistics()
    }
    
    console.log('\n' + '='.repeat(40))
    
    // 5. Check index usage
    await checkIndexUsage()
    
    const duration = ((Date.now() - startTime) / 1000).toFixed(2)
    console.log(`\n✅ Maintenance completed in ${duration}s`)
    
  } catch (error) {
    console.error('❌ Maintenance failed:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

// CLI execution
async function main() {
  const args = process.argv.slice(2)
  const command = args[0] || 'full'
  const dryRun = args.includes('--dry-run')
  
  try {
      switch (command) {
        case 'analyze':
          await analyzeDatabase()
          break
          
        case 'clean':
          await cleanOldData(dryRun)
          break
          
        case 'integrity':
          await checkDataIntegrity()
          break
          
        case 'indexes':
          await checkIndexUsage()
          break
          
        case 'vacuum':
          await vacuumDatabase()
          break
          
        case 'full':
          await runFullMaintenance(dryRun)
          break
          
        default:
          console.log('Usage:')
          console.log('  npm run db:maintenance [analyze|clean|integrity|indexes|vacuum|full] [--dry-run]')
          break
      }
  } catch (error) {
    console.error('❌ Maintenance operation failed:', error)
    process.exit(1)
  }
}

// Only run if executed directly
if (require.main === module) {
  main()
}