import { PrismaClient, QuestionType, SchoolLevel, Difficulty } from '@prisma/client'

const prisma = new PrismaClient()

const sampleQuestions = [
  {
    categoryId: 'science-mathematics',
    prompt: 'What is the powerhouse of the cell?',
    answer: 'Mitochondria',
    explanation: 'Mitochondria are organelles that generate most of the cell\'s supply of adenosine triphosphate (ATP), used as a source of chemical energy.',
    difficulty: Difficulty.EASY,
    questionType: QuestionType.TOSSUP,
    schoolLevel: SchoolLevel.HIGH_SCHOOL,
    sourceSet: 'Sample Questions',
    year: 2024,
    roundNumber: 1,
    questionNumber: 1,
    metadata: {
      topic: 'Biology',
      subtopic: 'Cell Biology',
      sample: true
    }
  },
  {
    categoryId: 'science-mathematics',
    prompt: 'What is the chemical formula for water?',
    answer: 'H2O',
    explanation: 'Water consists of two hydrogen atoms bonded to one oxygen atom.',
    difficulty: Difficulty.EASY,
    questionType: QuestionType.TOSSUP,
    schoolLevel: SchoolLevel.MIDDLE_SCHOOL,
    sourceSet: 'Sample Questions',
    year: 2024,
    roundNumber: 1,
    questionNumber: 2,
    metadata: {
      topic: 'Chemistry',
      subtopic: 'Basic Compounds',
      sample: true
    }
  },
  {
    categoryId: 'science-mathematics',
    prompt: 'What is Newton\'s second law of motion?',
    answer: 'F = ma (Force equals mass times acceleration)',
    explanation: 'Newton\'s second law states that the force acting on an object is equal to the mass of that object times its acceleration.',
    difficulty: Difficulty.MEDIUM,
    questionType: QuestionType.TOSSUP,
    schoolLevel: SchoolLevel.HIGH_SCHOOL,
    sourceSet: 'Sample Questions',
    year: 2024,
    roundNumber: 1,
    questionNumber: 3,
    metadata: {
      topic: 'Physics',
      subtopic: 'Mechanics',
      sample: true
    }
  },
  {
    categoryId: 'science-mathematics',
    prompt: 'What is the derivative of x^2?',
    answer: '2x',
    explanation: 'Using the power rule for derivatives, d/dx(x^n) = nx^(n-1), so d/dx(x^2) = 2x^1 = 2x.',
    difficulty: Difficulty.MEDIUM,
    questionType: QuestionType.TOSSUP,
    schoolLevel: SchoolLevel.HIGH_SCHOOL,
    sourceSet: 'Sample Questions',
    year: 2024,
    roundNumber: 1,
    questionNumber: 4,
    metadata: {
      topic: 'Mathematics',
      subtopic: 'Calculus',
      sample: true
    }
  },
  {
    categoryId: 'science-mathematics',
    prompt: 'BONUS: Name three types of rock formations.',
    answer: 'Igneous, Sedimentary, Metamorphic',
    explanation: 'The three main types of rocks are igneous (formed from cooled magma), sedimentary (formed from compressed sediments), and metamorphic (formed from existing rocks under heat and pressure).',
    difficulty: Difficulty.MEDIUM,
    questionType: QuestionType.BONUS,
    schoolLevel: SchoolLevel.HIGH_SCHOOL,
    sourceSet: 'Sample Questions',
    year: 2024,
    roundNumber: 1,
    questionNumber: 5,
    metadata: {
      topic: 'Earth Science',
      subtopic: 'Geology',
      sample: true
    }
  }
]

async function createSampleQuestions() {
  console.log('🚀 Creating sample Science Bowl questions...')
  
  try {
    // Clear existing sample questions
    await prisma.question.deleteMany({
      where: {
        sourceSet: 'Sample Questions'
      }
    })
    
    // Create sample questions
    const result = await prisma.question.createMany({
      data: sampleQuestions
    })
    
    console.log(`✅ Created ${result.count} sample questions`)
    
    // Display stats
    const totalQuestions = await prisma.question.count()
    const totalCategories = await prisma.category.count()
    
    console.log('\n📊 Database Stats:')
    console.log(`   Total Categories: ${totalCategories}`)
    console.log(`   Total Questions: ${totalQuestions}`)
    console.log(`   Sample Questions: ${result.count}`)
    
    console.log('\n🎉 Sample questions created successfully!')
    console.log('You can now test the application with these questions.')
    
  } catch (error) {
    console.error('❌ Failed to create sample questions:', error)
    throw error
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  createSampleQuestions()
    .catch((error) => {
      console.error('❌ Script failed:', error)
      process.exit(1)
    })
    .finally(async () => {
      await prisma.$disconnect()
    })
}

export { createSampleQuestions }