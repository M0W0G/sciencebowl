import { prisma } from '../src/lib/prisma'

async function cleanupOldSessions() {
  console.log('🧹 Cleaning up old sessions...\n')
  
  try {
    // Find sessions older than 2 hours that are still ACTIVE
    const twoHoursAgo = new Date()
    twoHoursAgo.setHours(twoHoursAgo.getHours() - 2)
    
    const oldActiveSessions = await prisma.practiceSession.findMany({
      where: {
        status: 'ACTIVE',
        createdAt: {
          lt: twoHoursAgo
        }
      },
      include: {
        user: { select: { email: true } },
        category: { select: { name: true } },
        answerAttempts: true
      }
    })
    
    console.log(`Found ${oldActiveSessions.length} old active sessions:`)
    
    for (const session of oldActiveSessions) {
      const ageHours = Math.floor((Date.now() - session.createdAt.getTime()) / (1000 * 60 * 60))
      const ageMinutes = Math.floor((Date.now() - session.createdAt.getTime()) / (1000 * 60))
      
      console.log(`📋 Session ${session.id}:`)
      console.log(`   User: ${session.user.email}`)
      console.log(`   Category: ${session.category.name}`)
      console.log(`   Age: ${ageHours}h ${ageMinutes % 60}m`)
      console.log(`   Questions: ${session.questionsCount}`)
      console.log(`   Attempts: ${session.answerAttempts.length}`)
      console.log(`   Time Spent: ${session.timeSpent}s`)
      
      // Calculate actual elapsed time and update it
      const actualElapsed = Math.floor((Date.now() - session.startedAt.getTime()) / 1000)
      
      if (session.answerAttempts.length > 0) {
        // Session has progress, mark as ABANDONED but preserve data
        console.log(`   → Marking as ABANDONED (has progress)`)
        await prisma.practiceSession.update({
          where: { id: session.id },
          data: {
            status: 'ABANDONED',
            completedAt: new Date(),
            timeSpent: Math.max(session.timeSpent, actualElapsed) // Use the larger value
          }
        })
      } else {
        // Empty session, can be deleted
        console.log(`   → Deleting empty session`)
        await prisma.practiceSession.delete({
          where: { id: session.id }
        })
      }
      console.log('')
    }
    
    if (oldActiveSessions.length === 0) {
      console.log('No old active sessions found.')
    }
    
  } catch (error) {
    console.error('Error cleaning up sessions:', error)
  } finally {
    await prisma.$disconnect()
  }
}

cleanupOldSessions()