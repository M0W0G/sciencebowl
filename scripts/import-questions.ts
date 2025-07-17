import { PrismaClient, QuestionType, SchoolLevel, Difficulty } from '@prisma/client'
import fs from 'fs'
import path from 'path'

const prisma = new PrismaClient()

interface SourceQuestion {
  id?: string
  category?: string
  question?: string
  answer?: string
  type?: string
  level?: string
  year?: number
  round?: number
  questionNumber?: number
  source?: string
  [key: string]: any
}

interface ImportStats {
  total: number
  imported: number
  skipped: number
  errors: number
}

// Mapping from source categories to our category IDs
const categoryMapping: Record<string, string> = {
  'biology': 'biology',
  'chemistry': 'chemistry', 
  'physics': 'physics',
  'mathematics': 'mathematics',
  'math': 'mathematics',
  'earth science': 'earth-space',
  'earth and space': 'earth-space',
  'astronomy': 'astronomy-cosmology',
  'energy': 'physics', // Map energy questions to physics
  'computer science': 'computer-science',
  'general science': 'science-mathematics' // Root category for general questions
}

function mapCategory(sourceCategory: string): string {
  const normalized = sourceCategory.toLowerCase().trim()
  return categoryMapping[normalized] || 'science-mathematics' // Default to root category
}

function mapQuestionType(sourceType?: string): QuestionType {
  if (!sourceType) return QuestionType.TOSSUP
  
  const normalized = sourceType.toLowerCase()
  if (normalized.includes('bonus')) return QuestionType.BONUS
  if (normalized.includes('multiple') || normalized.includes('choice')) return QuestionType.MULTIPLE_CHOICE
  return QuestionType.TOSSUP
}

function mapSchoolLevel(sourceLevel?: string): SchoolLevel | null {
  if (!sourceLevel) return null
  
  const normalized = sourceLevel.toLowerCase()
  if (normalized.includes('middle') || normalized.includes('ms')) return SchoolLevel.MIDDLE_SCHOOL
  if (normalized.includes('high') || normalized.includes('hs')) return SchoolLevel.HIGH_SCHOOL
  return null
}

function mapDifficulty(source?: any): Difficulty {
  // Default difficulty assignment based on school level or other heuristics
  // This can be enhanced with ML-based difficulty estimation later
  return Difficulty.MEDIUM
}

function cleanText(text?: string): string {
  if (!text) return ''
  return text
    .replace(/\s+/g, ' ') // Replace multiple spaces with single space
    .replace(/\n+/g, ' ') // Replace newlines with spaces
    .trim()
}

async function importQuestionsFromFile(filePath: string): Promise<ImportStats> {
  console.log(`📂 Reading questions from: ${filePath}`)
  
  const stats: ImportStats = {
    total: 0,
    imported: 0,
    skipped: 0,
    errors: 0
  }
  
  try {
    const fileContent = fs.readFileSync(filePath, 'utf-8')
    const questions: SourceQuestion[] = JSON.parse(fileContent)
    
    stats.total = questions.length
    console.log(`📊 Found ${stats.total} questions to process`)
    
    // Ensure all categories exist
    console.log('🔄 Ensuring categories exist...')
    const uniqueCategories = new Set(questions.map(q => mapCategory(q.category || '')))
    for (const categoryId of uniqueCategories) {
      try {
        await prisma.category.findUniqueOrThrow({
          where: { id: categoryId }
        })
      } catch {
        console.log(`⚠️  Category ${categoryId} not found, skipping questions for this category`)
      }
    }
    
    // Import questions in batches
    const batchSize = 100
    for (let i = 0; i < questions.length; i += batchSize) {
      const batch = questions.slice(i, i + batchSize)
      
      console.log(`📦 Processing batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(questions.length / batchSize)}`)
      
      const questionData = batch.map((sourceQuestion) => {
        const categoryId = mapCategory(sourceQuestion.category || '')
        
        // Skip if no valid question or answer
        if (!sourceQuestion.question || !sourceQuestion.answer) {
          stats.skipped++
          return null
        }
        
        return {
          categoryId,
          prompt: cleanText(sourceQuestion.question),
          answer: cleanText(sourceQuestion.answer),
          explanation: sourceQuestion.explanation ? cleanText(sourceQuestion.explanation) : null,
          difficulty: mapDifficulty(sourceQuestion),
          questionType: mapQuestionType(sourceQuestion.type),
          schoolLevel: mapSchoolLevel(sourceQuestion.level),
          sourceSet: sourceQuestion.source || null,
          year: sourceQuestion.year || null,
          roundNumber: sourceQuestion.round || null,
          questionNumber: sourceQuestion.questionNumber || null,
          metadata: {
            originalId: sourceQuestion.id,
            originalCategory: sourceQuestion.category,
            rawData: sourceQuestion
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

async function importQuestionsFromDirectory(dirPath: string): Promise<ImportStats> {
  const totalStats: ImportStats = {
    total: 0,
    imported: 0,
    skipped: 0,
    errors: 0
  }
  
  console.log(`📁 Scanning directory: ${dirPath}`)
  
  const files = fs.readdirSync(dirPath)
  const jsonFiles = files.filter(file => file.endsWith('.json'))
  
  console.log(`📋 Found ${jsonFiles.length} JSON files to process`)
  
  for (const file of jsonFiles) {
    const filePath = path.join(dirPath, file)
    console.log(`\n🔄 Processing file: ${file}`)
    
    const fileStats = await importQuestionsFromFile(filePath)
    
    totalStats.total += fileStats.total
    totalStats.imported += fileStats.imported
    totalStats.skipped += fileStats.skipped
    totalStats.errors += fileStats.errors
    
    console.log(`📊 File stats - Total: ${fileStats.total}, Imported: ${fileStats.imported}, Skipped: ${fileStats.skipped}, Errors: ${fileStats.errors}`)
  }
  
  return totalStats
}

// Main import function
export async function importScienceBowlQuestions(sourcePath: string) {
  console.log('🚀 Starting Science Bowl question import...')
  console.log(`📂 Source path: ${sourcePath}`)
  
  const stats = fs.statSync(sourcePath)
  
  let importStats: ImportStats
  
  if (stats.isDirectory()) {
    importStats = await importQuestionsFromDirectory(sourcePath)
  } else if (stats.isFile() && sourcePath.endsWith('.json')) {
    importStats = await importQuestionsFromFile(sourcePath)
  } else {
    throw new Error('Source path must be a JSON file or directory containing JSON files')
  }
  
  console.log('\n🎉 Import completed!')
  console.log(`📊 Final Stats:`)
  console.log(`   Total questions processed: ${importStats.total}`)
  console.log(`   Successfully imported: ${importStats.imported}`)
  console.log(`   Skipped: ${importStats.skipped}`)
  console.log(`   Errors: ${importStats.errors}`)
  console.log(`   Success rate: ${((importStats.imported / importStats.total) * 100).toFixed(1)}%`)
  
  return importStats
}

// CLI usage
if (import.meta.url === `file://${process.argv[1]}`) {
  const sourcePath = process.argv[2]
  
  if (!sourcePath) {
    console.error('❌ Please provide a source path')
    console.log('Usage: npx tsx scripts/import-questions.ts <path-to-json-file-or-directory>')
    process.exit(1)
  }
  
  importScienceBowlQuestions(sourcePath)
    .catch((error) => {
      console.error('❌ Import failed:', error)
      process.exit(1)
    })
    .finally(async () => {
      await prisma.$disconnect()
    })
}