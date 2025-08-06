import { PrismaClient, UserRole, Difficulty, QuestionType, SchoolLevel } from '@prisma/client'
import { seedCategories } from './seeds/categories'

const prisma = new PrismaClient()

async function seedSampleQuestions() {
  console.log('📚 Seeding sample science questions...')
  
  const sampleQuestions = [
    {
      categoryId: 'biology',
      prompt: 'What is the process by which green plants convert light energy into chemical energy?',
      answer: 'Photosynthesis',
      explanation: 'Photosynthesis is the process where plants use chlorophyll to capture sunlight and convert carbon dioxide and water into glucose and oxygen.',
      difficulty: Difficulty.EASY,
      questionType: QuestionType.SHORT_ANSWER,
      schoolLevel: SchoolLevel.MIDDLE_SCHOOL
    },
    {
      categoryId: 'chemistry',
      prompt: 'What is the chemical formula for water?',
      answer: 'H2O',
      explanation: 'Water consists of two hydrogen atoms covalently bonded to one oxygen atom.',
      difficulty: Difficulty.EASY,
      questionType: QuestionType.SHORT_ANSWER,
      schoolLevel: SchoolLevel.MIDDLE_SCHOOL
    },
    {
      categoryId: 'physics',
      prompt: 'What is the acceleration due to gravity on Earth?',
      answer: '9.8 meters per second squared (or 9.8 m/s²)',
      explanation: 'The standard acceleration due to gravity at Earth\'s surface is approximately 9.8 m/s².',
      difficulty: Difficulty.EASY,
      questionType: QuestionType.SHORT_ANSWER,
      schoolLevel: SchoolLevel.HIGH_SCHOOL
    },
    {
      categoryId: 'chemistry',
      prompt: 'Balance the following equation: C2H6 + O2 → CO2 + H2O',
      answer: '2C2H6 + 7O2 → 4CO2 + 6H2O',
      explanation: 'In combustion of ethane, each molecule requires 3.5 oxygen molecules to produce 2 carbon dioxide and 3 water molecules.',
      difficulty: Difficulty.MEDIUM,
      questionType: QuestionType.SHORT_ANSWER,
      schoolLevel: SchoolLevel.HIGH_SCHOOL
    }
  ]
  
  const createdQuestions = []
  for (const questionData of sampleQuestions) {
    try {
      const question = await prisma.question.create({
        data: {
          ...questionData,
          sourceSet: 'seed-data',
          metadata: {
            seeded: true,
            createdAt: new Date().toISOString()
          }
        }
      })
      createdQuestions.push(question)
    } catch (error) {
      // Skip if question already exists
      console.log(`⚠️  Skipping existing sample question`)
    }
  }
  
  // Create difficulty records for IRT calibration
  if (createdQuestions.length > 0) {
    const difficultyData = createdQuestions.map(question => ({
      questionId: question.id,
      irtDifficulty: 0.0,
      discriminationIndex: 1.0,
      guessingParameter: question.questionType === QuestionType.MULTIPLE_CHOICE ? 0.25 : 0.0,
      empiricalDifficulty: 0.5,
      responseCount: 0
    }))
    
    await prisma.questionDifficulty.createMany({
      data: difficultyData,
      skipDuplicates: true
    })
    
    console.log(`✅ Seeded ${createdQuestions.length} sample questions with difficulty records`)
  }
}

async function main() {
  console.log('🚀 Starting database seeding...')
  
  try {
    // Step 1: Seed categories from our topic hierarchy
    console.log('\n📂 Step 1: Seeding categories...')
    await seedCategories()
    
    // Step 2: Seed sample questions for testing
    console.log('\n📚 Step 2: Seeding sample questions...')
    await seedSampleQuestions()
    
    // Step 3: Log completion
    console.log('\n🎉 Database seeding completed successfully!')
    console.log('\n📋 Next steps:')
    console.log('1. Import science questions using:')
    console.log('   npx tsx scripts/import-science-questions.ts path/to/questions.json')
    console.log('2. Create your admin user by logging in with Auth0')
    console.log('3. Test the application with the sample questions')
    
    // Step 4: Display database stats
    const categoryCount = await prisma.category.count()
    const questionCount = await prisma.question.count()
    const userCount = await prisma.user.count()
    
    console.log('\n📊 Current database stats:')
    console.log(`   Categories: ${categoryCount}`)
    console.log(`   Questions: ${questionCount}`)
    console.log(`   Users: ${userCount}`)
    
  } catch (error) {
    console.error('❌ Seeding failed:', error)
    throw error
  }
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })