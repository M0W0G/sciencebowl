/**
 * Import Script for Science Bowl Questions
 * This script imports only science-related questions and properly categorizes them
 */

import { PrismaClient, QuestionType, SchoolLevel, Difficulty } from '@prisma/client'
import fs from 'fs'
import path from 'path'
import { logger } from '../src/lib/logger'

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
  explanation?: string
  [key: string]: any
}

interface ImportStats {
  total: number
  scienceQuestions: number
  imported: number
  skipped: number
  errors: number
  byCategory: Record<string, number>
  byDifficulty: Record<string, number>
  byType: Record<string, number>
}

// Science categories only - exclude non-science categories
const SCIENCE_CATEGORIES = [
  'biology',
  'chemistry', 
  'physics',
  'earth science',
  'earth and space',
  'astronomy',
  'energy',
  'general science',
  'environmental science',
  'geology',
  'meteorology',
  'oceanography',
  'space science',
  'life science',
  'physical science'
]

// Mapping from source categories to our category IDs
const categoryMapping: Record<string, string> = {
  'biology': 'biology',
  'life science': 'biology',
  'chemistry': 'chemistry',
  'physics': 'physics',
  'physical science': 'physics',
  'earth science': 'earth-space',
  'earth and space': 'earth-space',
  'geology': 'earth-space',
  'meteorology': 'earth-space',
  'oceanography': 'earth-space',
  'astronomy': 'astronomy-cosmology',
  'space science': 'astronomy-cosmology',
  'energy': 'physics',
  'environmental science': 'earth-space',
  'general science': 'other-science'
}

function isScienceQuestion(sourceCategory?: string): boolean {
  if (!sourceCategory) return false
  const normalized = sourceCategory.toLowerCase().trim()
  return SCIENCE_CATEGORIES.some(cat => normalized.includes(cat))
}

function mapCategory(sourceCategory: string): string | null {
  const normalized = sourceCategory.toLowerCase().trim()
  
  // Direct mapping
  for (const [source, target] of Object.entries(categoryMapping)) {
    if (normalized.includes(source)) {
      return target
    }
  }
  
  // If it's still a science category but not mapped, put in other-science
  if (isScienceQuestion(sourceCategory)) {
    return 'other-science'
  }
  
  return null
}

function mapQuestionType(sourceType?: string): QuestionType {
  if (!sourceType) return QuestionType.TOSSUP
  
  const normalized = sourceType.toLowerCase()
  if (normalized.includes('bonus')) return QuestionType.BONUS
  if (normalized.includes('multiple') || normalized.includes('choice')) return QuestionType.MULTIPLE_CHOICE
  if (normalized.includes('short')) return QuestionType.SHORT_ANSWER
  return QuestionType.TOSSUP
}

function mapSchoolLevel(sourceLevel?: string): SchoolLevel | null {
  if (!sourceLevel) return null
  
  const normalized = sourceLevel.toLowerCase()
  if (normalized.includes('middle') || normalized.includes('ms')) return SchoolLevel.MIDDLE_SCHOOL
  if (normalized.includes('high') || normalized.includes('hs')) return SchoolLevel.HIGH_SCHOOL
  return null
}

function estimateDifficulty(question: SourceQuestion): Difficulty {
  // Enhanced difficulty estimation based on multiple factors
  const text = (question.question || '').toLowerCase()
  const answer = (question.answer || '').toLowerCase()
  
  // Word count as a factor
  const wordCount = text.split(' ').length
  
  // Technical terms indicate higher difficulty
  const technicalTerms = [
    'quantum', 'thermodynamic', 'electromagnetic', 'relativistic',
    'stoichiometric', 'isotope', 'enzyme', 'catalyst', 'synthesis',
    'oxidation', 'reduction', 'enthalpy', 'entropy', 'equilibrium',
    'derivative', 'integral', 'vector', 'tensor', 'polynomial'
  ]
  const technicalCount = technicalTerms.filter(term => text.includes(term)).length
  
  // School level as a factor
  const isHighSchool = mapSchoolLevel(question.level) === SchoolLevel.HIGH_SCHOOL
  
  // Calculate difficulty score
  let score = 0
  if (wordCount > 100) score += 2
  else if (wordCount > 50) score += 1
  
  score += technicalCount * 1.5
  
  if (isHighSchool) score += 1
  if (question.type?.includes('bonus')) score += 1
  
  // Map score to difficulty
  if (score >= 4) return Difficulty.VERY_HARD
  if (score >= 2.5) return Difficulty.HARD
  if (score >= 1) return Difficulty.MEDIUM
  return Difficulty.EASY
}

function cleanText(text?: string): string {
  if (!text) return ''
  return text
    .replace(/\s+/g, ' ')
    .replace(/\n+/g, ' ')
    .replace(/\t+/g, ' ')
    .replace(/[""]/g, '"')
    .replace(/['']/g, "'")
    .trim()
}

async function ensureCategories() {
  console.log('🔄 Ensuring science categories exist...')
  
  const categories = [
    { id: 'science-mathematics', name: 'Science & Mathematics', parentId: null },
    { id: 'biology', name: 'Biology', parentId: 'science-mathematics' },
    { id: 'chemistry', name: 'Chemistry', parentId: 'science-mathematics' },
    { id: 'physics', name: 'Physics', parentId: 'science-mathematics' },
    { id: 'earth-space', name: 'Earth & Space Science', parentId: 'science-mathematics' },
    { id: 'astronomy-cosmology', name: 'Astronomy & Cosmology', parentId: 'science-mathematics' },
    { id: 'other-science', name: 'Other Science', parentId: 'science-mathematics' }
  ]
  
  for (const category of categories) {
    await prisma.category.upsert({
      where: { id: category.id },
      update: { name: category.name },
      create: category
    })
  }
  
  console.log('✅ Categories ready')
}

async function createQuestionDifficulties(questionIds: string[]) {
  console.log('📊 Creating difficulty records for IRT calibration...')
  
  const difficultyData = questionIds.map(questionId => ({
    questionId,
    irtDifficulty: 0.0, // Neutral starting point
    discriminationIndex: 1.0, // Standard discrimination
    guessingParameter: 0.25, // Standard guessing for multiple choice
    empiricalDifficulty: 0.5, // Will be updated with actual data
    responseCount: 0
  }))
  
  await prisma.questionDifficulty.createMany({
    data: difficultyData,
    skipDuplicates: true
  })
  
  console.log('✅ Difficulty records created')
}

export async function importScienceBowlQuestions(
  sourcePath: string,
  options: { 
    overwrite?: boolean,
    maxQuestions?: number,
    schoolLevel?: SchoolLevel
  } = {}
): Promise<ImportStats> {
  const stats: ImportStats = {
    total: 0,
    scienceQuestions: 0,
    imported: 0,
    skipped: 0,
    errors: 0,
    byCategory: {},
    byDifficulty: {},
    byType: {}
  }
  
  try {
    // Ensure categories exist
    await ensureCategories()
    
    // Clear existing data if overwrite is true
    if (options.overwrite) {
      console.log('🗑️  Clearing existing questions...')
      await prisma.$transaction([
        prisma.answerAttempt.deleteMany({}),
        prisma.adaptiveResponse.deleteMany({}),
        prisma.questionDifficulty.deleteMany({}),
        prisma.question.deleteMany({})
      ])
    }
    
    // Read source file
    console.log(`📂 Reading questions from: ${sourcePath}`)
    const fileContent = fs.readFileSync(sourcePath, 'utf-8')
    const allQuestions: SourceQuestion[] = JSON.parse(fileContent)
    
    stats.total = allQuestions.length
    console.log(`📊 Found ${stats.total} total questions`)
    
    // Filter for science questions only
    const scienceQuestions = allQuestions.filter(q => isScienceQuestion(q.category))
    stats.scienceQuestions = scienceQuestions.length
    console.log(`🧪 Found ${stats.scienceQuestions} science questions`)
    
    // Apply additional filters
    let questionsToImport = scienceQuestions
    if (options.schoolLevel) {
      questionsToImport = questionsToImport.filter(q => 
        mapSchoolLevel(q.level) === options.schoolLevel
      )
      console.log(`🎓 Filtered to ${questionsToImport.length} ${options.schoolLevel} questions`)
    }
    
    if (options.maxQuestions && questionsToImport.length > options.maxQuestions) {
      questionsToImport = questionsToImport.slice(0, options.maxQuestions)
      console.log(`📉 Limited to ${options.maxQuestions} questions`)
    }
    
    // Import questions in batches
    const batchSize = 100
    const createdQuestionIds: string[] = []
    
    for (let i = 0; i < questionsToImport.length; i += batchSize) {
      const batch = questionsToImport.slice(i, i + batchSize)
      const batchNumber = Math.floor(i / batchSize) + 1
      const totalBatches = Math.ceil(questionsToImport.length / batchSize)
      
      console.log(`📦 Processing batch ${batchNumber}/${totalBatches}`)
      
      for (const sourceQuestion of batch) {
        try {
          const categoryId = mapCategory(sourceQuestion.category || '')
          
          if (!categoryId || !sourceQuestion.question || !sourceQuestion.answer) {
            stats.skipped++
            continue
          }
          
          const difficulty = estimateDifficulty(sourceQuestion)
          const questionType = mapQuestionType(sourceQuestion.type)
          
          const question = await prisma.question.create({
            data: {
              categoryId,
              prompt: cleanText(sourceQuestion.question),
              answer: cleanText(sourceQuestion.answer),
              explanation: sourceQuestion.explanation ? cleanText(sourceQuestion.explanation) : null,
              difficulty,
              questionType,
              schoolLevel: mapSchoolLevel(sourceQuestion.level),
              sourceSet: sourceQuestion.source || null,
              year: sourceQuestion.year || null,
              roundNumber: sourceQuestion.round || null,
              questionNumber: sourceQuestion.questionNumber || null,
              metadata: {
                originalId: sourceQuestion.id,
                originalCategory: sourceQuestion.category,
                importedAt: new Date().toISOString()
              }
            }
          })
          
          createdQuestionIds.push(question.id)
          stats.imported++
          
          // Update statistics
          stats.byCategory[categoryId] = (stats.byCategory[categoryId] || 0) + 1
          stats.byDifficulty[difficulty] = (stats.byDifficulty[difficulty] || 0) + 1
          stats.byType[questionType] = (stats.byType[questionType] || 0) + 1
          
        } catch (error) {
          stats.errors++
          console.error(`❌ Error importing question:`, error)
        }
      }
      
      // Log progress
      console.log(`✅ Batch ${batchNumber} complete: ${stats.imported} imported, ${stats.skipped} skipped, ${stats.errors} errors`)
    }
    
    // Create difficulty records for IRT
    if (createdQuestionIds.length > 0) {
      await createQuestionDifficulties(createdQuestionIds)
    }
    
    // Final statistics
    console.log('\n📊 Import Complete!')
    console.log('=====================================')
    console.log(`Total questions processed: ${stats.total}`)
    console.log(`Science questions found: ${stats.scienceQuestions}`)
    console.log(`Successfully imported: ${stats.imported}`)
    console.log(`Skipped: ${stats.skipped}`)
    console.log(`Errors: ${stats.errors}`)
    console.log('\nBy Category:')
    Object.entries(stats.byCategory).forEach(([cat, count]) => {
      console.log(`  ${cat}: ${count}`)
    })
    console.log('\nBy Difficulty:')
    Object.entries(stats.byDifficulty).forEach(([diff, count]) => {
      console.log(`  ${diff}: ${count}`)
    })
    console.log('\nBy Type:')
    Object.entries(stats.byType).forEach(([type, count]) => {
      console.log(`  ${type}: ${count}`)
    })
    
    return stats
    
  } catch (error) {
    console.error('❌ Import failed:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

// CLI execution
if (require.main === module) {
  const args = process.argv.slice(2)
  const sourcePath = args[0] || './data/science-bowl-questions.json'
  const overwrite = args.includes('--overwrite')
  const maxQuestions = args.find(arg => arg.startsWith('--max='))?.split('=')[1]
  const level = args.find(arg => arg.startsWith('--level='))?.split('=')[1]
  
  console.log('🚀 Science Bowl Question Importer')
  console.log('=====================================')
  console.log(`Source: ${sourcePath}`)
  console.log(`Overwrite: ${overwrite}`)
  if (maxQuestions) console.log(`Max questions: ${maxQuestions}`)
  if (level) console.log(`School level: ${level}`)
  console.log('=====================================\n')
  
  importScienceBowlQuestions(sourcePath, {
    overwrite,
    maxQuestions: maxQuestions ? parseInt(maxQuestions) : undefined,
    schoolLevel: level as SchoolLevel | undefined
  })
    .then(stats => {
      console.log('\n✅ Import completed successfully!')
      process.exit(0)
    })
    .catch(error => {
      console.error('\n❌ Import failed:', error)
      process.exit(1)
    })
}