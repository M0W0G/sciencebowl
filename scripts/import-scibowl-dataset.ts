import { PrismaClient, QuestionType, SchoolLevel, Difficulty } from '@prisma/client'
import fs from 'fs'
import path from 'path'

const prisma = new PrismaClient()

interface ScibowlQuestion {
  set_name: string
  level: string
  bonus: boolean
  round_name: string
  num: number
  question_image: string
  page: number
  parsed_answer: string
  answer_image: string
  category: string
  type: string
}

interface ScibowlDataset {
  questions: ScibowlQuestion[]
}

interface ImportStats {
  total: number
  imported: number
  skipped: number
  errors: number
}

// Mapping from scibowl categories to our category IDs
const categoryMapping: Record<string, string> = {
  'BIOLOGY': 'science-mathematics',
  'CHEMISTRY': 'science-mathematics', 
  'PHYSICS': 'science-mathematics',
  'MATHEMATICS': 'science-mathematics',
  'MATH': 'science-mathematics',
  'EARTH SCIENCE': 'science-mathematics',
  'EARTH AND SPACE': 'science-mathematics',
  'ASTRONOMY': 'science-mathematics',
  'ENERGY': 'science-mathematics',
  'COMPUTER SCIENCE': 'science-mathematics',
  'GENERAL SCIENCE': 'science-mathematics'
}

function mapCategory(sourceCategory: string): string {
  const normalized = sourceCategory.toUpperCase().trim()
  return categoryMapping[normalized] || 'science-mathematics'
}

function mapQuestionType(sourceType: string, isBonus: boolean): QuestionType {
  if (isBonus) return QuestionType.BONUS
  
  const normalized = sourceType.toUpperCase()
  if (normalized === 'MC') return QuestionType.MULTIPLE_CHOICE
  return QuestionType.TOSSUP
}

function mapSchoolLevel(level: string): SchoolLevel {
  return level.toUpperCase() === 'HS' ? SchoolLevel.HIGH_SCHOOL : SchoolLevel.MIDDLE_SCHOOL
}

function extractYear(setName: string): number | null {
  // Try to extract year from set name like "2018-HS-Sample-Set-1"
  const yearMatch = setName.match(/(\d{4})/)
  return yearMatch ? parseInt(yearMatch[1]) : null
}

function extractRoundNumber(roundName: string): number | null {
  const roundMatch = roundName.match(/(\d+)/)
  return roundMatch ? parseInt(roundMatch[1]) : null
}

function generatePlaceholderQuestion(question: ScibowlQuestion): string {
  return `[Image-based question from ${question.set_name}, ${question.round_name}, question ${question.num + 1}]`
}

async function importScibowlDataset(filePath: string): Promise<ImportStats> {
  console.log(`📂 Reading Science Bowl dataset from: ${filePath}`)
  
  const stats: ImportStats = {
    total: 0,
    imported: 0,
    skipped: 0,
    errors: 0
  }
  
  try {
    const fileContent = fs.readFileSync(filePath, 'utf-8')
    const dataset: ScibowlDataset = JSON.parse(fileContent)
    
    stats.total = dataset.questions.length
    console.log(`📊 Found ${stats.total} questions to process`)
    
    // Import questions in batches
    const batchSize = 500
    for (let i = 0; i < dataset.questions.length; i += batchSize) {
      const batch = dataset.questions.slice(i, i + batchSize)
      
      console.log(`📦 Processing batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(dataset.questions.length / batchSize)}`)
      
      const questionData = batch.map((question) => {
        // Skip if no answer
        if (!question.parsed_answer) {
          stats.skipped++
          return null
        }
        
        const categoryId = mapCategory(question.category)
        const year = extractYear(question.set_name)
        const roundNumber = extractRoundNumber(question.round_name)
        
        // Create image URLs (assuming they'll be served from /images/scibowl/)
        const imageBaseUrl = '/images/scibowl'
        const questionImageUrl = question.question_image ? `${imageBaseUrl}/${question.level.toLowerCase()}/${question.question_image}` : null
        const answerImageUrl = question.answer_image ? `${imageBaseUrl}/${question.level.toLowerCase()}/${question.answer_image}` : null
        
        return {
          categoryId,
          prompt: generatePlaceholderQuestion(question),
          answer: question.parsed_answer,
          explanation: answerImageUrl ? `Answer explanation available as image: ${answerImageUrl}` : null,
          difficulty: Difficulty.MEDIUM,
          questionType: mapQuestionType(question.type, question.bonus),
          schoolLevel: mapSchoolLevel(question.level),
          sourceSet: question.set_name,
          year: year,
          roundNumber: roundNumber,
          questionNumber: question.num + 1, // Convert 0-based to 1-based
          imageUrl: questionImageUrl,
          metadata: {
            originalData: question,
            hasQuestionImage: !!question.question_image,
            hasAnswerImage: !!question.answer_image,
            scibowlType: question.type,
            scibowlCategory: question.category,
            pageNumber: question.page
          }
        }
      }).filter(Boolean)
      
      try {
        const result = await prisma.question.createMany({
          data: questionData as any[],
          skipDuplicates: true
        })
        
        stats.imported += result.count
        console.log(`✅ Imported ${result.count} questions in this batch`)
        
        // Progress update
        const progress = ((i + batchSize) / dataset.questions.length * 100).toFixed(1)
        console.log(`📈 Progress: ${progress}% (${stats.imported}/${stats.total} imported)`)
        
      } catch (error) {
        console.error(`❌ Failed to import batch:`, error)
        stats.errors += batch.length
      }
    }
    
  } catch (error) {
    console.error(`❌ Failed to read or parse file:`, error)
    stats.errors = stats.total
  }
  
  return stats
}

// Main import function
export async function importScienceBowlQuestions(filePath: string) {
  console.log('🚀 Starting Science Bowl question import...')
  console.log(`📂 Source file: ${filePath}`)
  
  if (!fs.existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`)
  }
  
  const stats = await importScibowlDataset(filePath)
  
  console.log('\n🎉 Import completed!')
  console.log(`📊 Final Stats:`)
  console.log(`   Total questions processed: ${stats.total}`)
  console.log(`   Successfully imported: ${stats.imported}`)
  console.log(`   Skipped: ${stats.skipped}`)
  console.log(`   Errors: ${stats.errors}`)
  console.log(`   Success rate: ${((stats.imported / stats.total) * 100).toFixed(1)}%`)
  
  return stats
}

// CLI usage
if (import.meta.url === `file://${process.argv[1]}`) {
  const filePath = process.argv[2] || './Scibowl_Questions/questions.json'
  
  console.log(`📂 Using file path: ${filePath}`)
  
  importScienceBowlQuestions(filePath)
    .catch((error) => {
      console.error('❌ Import failed:', error)
      process.exit(1)
    })
    .finally(async () => {
      await prisma.$disconnect()
    })
}