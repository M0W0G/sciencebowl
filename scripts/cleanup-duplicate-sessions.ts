import { prisma } from '../src/lib/prisma'

async function cleanupDuplicateSessions() {
  console.log('🧹 Cleaning up duplicate sessions...\n')
  
  try {
    // Delete the duplicate ACTIVE sessions we found
    const duplicateIds = ['cmd9a0mzm00k2y1c9xabe3v15', 'cmd9a0mzf00k0y1c95zjzqj4m']
    
    for (const sessionId of duplicateIds) {
      const session = await prisma.practiceSession.findUnique({
        where: { id: sessionId },
        include: {
          user: { select: { email: true } },
          category: { select: { name: true } },
          answerAttempts: true
        }
      })
      
      if (session) {
        console.log(`Found session ${sessionId}:`)
        console.log(`  User: ${session.user.email}`)
        console.log(`  Category: ${session.category.name}`)
        console.log(`  Status: ${session.status}`)
        console.log(`  Questions: ${session.questionsCount}`)
        console.log(`  Attempts: ${session.answerAttempts.length}`)
        
        if (session.answerAttempts.length === 0 && session.questionsCount === 0) {
          console.log(`  → Deleting empty session ${sessionId}`)
          await prisma.practiceSession.delete({
            where: { id: sessionId }
          })
        } else {
          console.log(`  → Keeping session with data`)
        }
      }
    }
    
    // Check for any remaining ACTIVE sessions
    const remainingActive = await prisma.practiceSession.findMany({
      where: { status: 'ACTIVE' },
      include: {
        user: { select: { email: true } },
        category: { select: { name: true } }
      }
    })
    
    console.log(`\n📊 Remaining active sessions: ${remainingActive.length}`)
    remainingActive.forEach(session => {
      console.log(`  - ${session.user.email}: ${session.category.name} (${session.questionsCount} questions)`)
    })
    
  } catch (error) {
    console.error('Error cleaning up sessions:', error)
  } finally {
    await prisma.$disconnect()
  }
}

cleanupDuplicateSessions()