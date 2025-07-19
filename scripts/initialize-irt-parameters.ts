/**
 * Initialize IRT parameters for imported questions
 * 
 * This script sets initial difficulty parameters based on the 
 * question's stated difficulty level. These will be calibrated
 * over time as users answer questions.
 */

import { PrismaClient, Difficulty } from '@prisma/client'

const prisma = new PrismaClient()

// Initial IRT parameter mappings based on difficulty
const DIFFICULTY_MAPPINGS = {
  [Difficulty.EASY]: {
    irtDifficulty: -1.0,      // Easier questions have negative difficulty
    discriminationIndex: 0.8,  // Lower discrimination for easy questions
    guessingParameter: 0.25    // Standard guessing parameter
  },
  [Difficulty.MEDIUM]: {
    irtDifficulty: 0.0,        // Medium centered at 0
    discriminationIndex: 1.2,  // Moderate discrimination
    guessingParameter: 0.25
  },
  [Difficulty.HARD]: {
    irtDifficulty: 1.0,        // Harder questions have positive difficulty
    discriminationIndex: 1.5,  // Higher discrimination
    guessingParameter: 0.20    // Slightly lower guessing for hard questions
  },
  [Difficulty.VERY_HARD]: {
    irtDifficulty: 2.0,        // Very hard questions
    discriminationIndex: 1.8,  // Highest discrimination
    guessingParameter: 0.15    // Lower guessing probability
  }
}

async function initializeIRTParameters() {
  console.log('🎯 Initializing IRT parameters for questions...')
  
  try {
    // Get all questions that don't have IRT parameters yet
    const questions = await prisma.question.findMany({
      where: {
        questionDifficulty: null
      },
      select: {
        id: true,
        difficulty: true
      }
    })
    
    console.log(`Found ${questions.length} questions without IRT parameters`)
    
    if (questions.length === 0) {
      console.log('✅ All questions already have IRT parameters')
      return
    }
    
    // Create IRT parameter records
    let created = 0
    let errors = 0
    
    for (const question of questions) {
      try {
        const params = DIFFICULTY_MAPPINGS[question.difficulty]
        
        // Add some random variation to make questions unique
        const variation = (Math.random() - 0.5) * 0.4 // ±0.2 variation
        
        await prisma.questionDifficulty.create({
          data: {
            questionId: question.id,
            irtDifficulty: params.irtDifficulty + variation,
            discriminationIndex: Math.max(0.5, params.discriminationIndex + (Math.random() - 0.5) * 0.3),
            guessingParameter: Math.max(0, Math.min(0.4, params.guessingParameter + (Math.random() - 0.5) * 0.1)),
            empiricalDifficulty: null, // Will be calculated from real responses
            responseCount: 0,
            lastCalibrated: new Date()
          }
        })
        
        created++
        
        if (created % 50 === 0) {
          console.log(`Progress: ${created}/${questions.length} questions initialized`)
        }
        
      } catch (error) {
        console.error(`Error initializing question ${question.id}:`, error)
        errors++
      }
    }
    
    console.log(`\n✅ IRT initialization complete!`)
    console.log(`   - Successfully initialized: ${created}`)
    console.log(`   - Errors: ${errors}`)
    
    // Verify the results
    const totalWithIRT = await prisma.questionDifficulty.count()
    console.log(`\n📊 Total questions with IRT parameters: ${totalWithIRT}`)
    
  } catch (error) {
    console.error('❌ Failed to initialize IRT parameters:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

// Run the initialization
initializeIRTParameters()
  .catch((error) => {
    console.error('Unexpected error:', error)
    process.exit(1)
  })