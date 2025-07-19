import { prisma } from '../src/lib/prisma'

async function deepSessionAudit() {
  console.log('🔍 DEEP SESSION AUDIT\n')
  
  try {
    // Get the active session we found earlier
    const activeSessionId = 'cmd9afxf70003y1zo6no23ngw'
    
    console.log('📋 ACTIVE SESSION DETAILS:')
    const session = await prisma.practiceSession.findUnique({
      where: { id: activeSessionId },
      include: {
        user: { select: { email: true, name: true, auth0Sub: true } },
        category: { select: { name: true } },
        answerAttempts: {
          include: {
            question: {
              select: { id: true, prompt: true, answer: true }
            }
          },
          orderBy: { attemptedAt: 'asc' }
        }
      }
    })

    if (!session) {
      console.log('❌ Session not found!')
      return
    }

    console.log(`ID: ${session.id}`)
    console.log(`User: ${session.user.email}`)
    console.log(`Auth0 Sub: ${session.user.auth0Sub}`)
    console.log(`Category: ${session.category.name}`)
    console.log(`Status: ${session.status}`)
    console.log(`Session Type: ${session.sessionType}`)
    console.log('')
    
    console.log('⏰ TIME TRACKING:')
    console.log(`Started At: ${session.startedAt}`)
    console.log(`Time Spent (DB): ${session.timeSpent} seconds`)
    console.log(`Created At: ${session.createdAt}`)
    console.log(`Updated At: ${session.updatedAt}`)
    
    const now = new Date()
    const actualElapsed = Math.floor((now.getTime() - session.startedAt.getTime()) / 1000)
    console.log(`Actual Elapsed: ${actualElapsed} seconds (${Math.floor(actualElapsed / 60)} minutes)`)
    console.log(`Time Discrepancy: ${actualElapsed - session.timeSpent} seconds`)
    console.log('')
    
    console.log('📊 SESSION PROGRESS:')
    console.log(`Questions Count: ${session.questionsCount}`)
    console.log(`Correct Answers: ${session.correctAnswers}`)
    console.log(`Answer Attempts: ${session.answerAttempts.length}`)
    console.log('')
    
    console.log('📝 CONFIGURATION:')
    console.log(JSON.stringify(session.configuration, null, 2))
    console.log('')
    
    console.log('🎯 ANSWER ATTEMPTS:')
    session.answerAttempts.forEach((attempt, index) => {
      console.log(`${index + 1}. Question: ${attempt.question.prompt?.substring(0, 50) || 'No prompt'}...`)
      console.log(`   Answer: ${attempt.submittedAnswer}`)
      console.log(`   Correct: ${attempt.isCorrect}`)
      console.log(`   Response Time: ${attempt.responseTime}ms`)
      console.log(`   Attempted At: ${attempt.attemptedAt}`)
      console.log('')
    })
    
    // Test time update functionality
    console.log('🧪 TESTING TIME UPDATE:')
    const testTimeSpent = actualElapsed
    console.log(`Attempting to update time to: ${testTimeSpent} seconds`)
    
    try {
      await prisma.practiceSession.update({
        where: { id: activeSessionId },
        data: {
          timeSpent: testTimeSpent,
          updatedAt: new Date()
        }
      })
      console.log('✅ Time update successful')
      
      // Verify the update
      const updatedSession = await prisma.practiceSession.findUnique({
        where: { id: activeSessionId },
        select: { timeSpent: true, updatedAt: true }
      })
      
      console.log(`Updated Time Spent: ${updatedSession?.timeSpent} seconds`)
      console.log(`Updated At: ${updatedSession?.updatedAt}`)
      
    } catch (error) {
      console.log('❌ Time update failed:', error)
    }
    
    console.log('')
    console.log('🔍 CHECKING FOR ISSUES:')
    
    // Check for data consistency issues
    if (session.questionsCount !== session.answerAttempts.length) {
      console.log(`❌ ISSUE: questionsCount (${session.questionsCount}) doesn't match answerAttempts length (${session.answerAttempts.length})`)
    } else {
      console.log(`✅ Question count matches attempt count`)
    }
    
    if (session.timeSpent === 0 && session.answerAttempts.length > 0) {
      console.log(`❌ ISSUE: timeSpent is 0 but session has ${session.answerAttempts.length} attempts`)
    } else {
      console.log(`✅ Time tracking appears to be working`)
    }
    
    if (session.status === 'ACTIVE' && actualElapsed > 7200) { // 2 hours
      console.log(`❌ ISSUE: Session is older than 2 hours but still ACTIVE`)
    } else {
      console.log(`✅ Session age is reasonable`)
    }
    
  } catch (error) {
    console.error('Error in deep session audit:', error)
  } finally {
    await prisma.$disconnect()
  }
}

deepSessionAudit()