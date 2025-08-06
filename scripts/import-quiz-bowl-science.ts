/**
 * Import Script for Quiz Bowl Science Questions
 * Handles the specific JSON format from quiz bowl databases and filters for science questions only
 */

import { PrismaClient, QuestionType, SchoolLevel, Difficulty } from '@prisma/client'
import fs from 'fs'
import { logger } from '../src/lib/logger'

const prisma = new PrismaClient()

interface QuizBowlQuestion {
  _id?: any
  question?: string
  question_sanitized?: string
  answer?: string
  answer_sanitized?: string
  category?: string
  subcategory?: string
  difficulty?: number
  set?: { name?: string, year?: number }
  packet?: { name?: string, number?: number }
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

// Science categories - case insensitive matching
const SCIENCE_CATEGORIES = [
  'biology',
  'chemistry', 
  'physics',
  'earth science',
  'earth and space',
  'astronomy',
  'energy',
  'science', // general science
  'life science',
  'physical science',
  'environmental science',
  'space science',
  'natural science'
]

// Science subcategories for more specific matching
const SCIENCE_SUBCATEGORIES = [
  'cell biology',
  'molecular biology',
  'genetics',
  'ecology',
  'evolution',
  'botany',
  'zoology',
  'anatomy',
  'physiology',
  'organic chemistry',
  'inorganic chemistry',
  'biochemistry',
  'physical chemistry',
  'mechanics',
  'electromagnetism',
  'thermodynamics',
  'quantum mechanics',
  'relativity',
  'particle physics',
  'astrophysics',
  'geology',
  'meteorology',
  'oceanography',
  'paleontology',
  'climatology'
]

function isScienceQuestion(category?: string, subcategory?: string): boolean {
  if (!category && !subcategory) return false
  
  const cat = (category || '').toLowerCase()
  const subcat = (subcategory || '').toLowerCase()
  
  // Check main category
  if (SCIENCE_CATEGORIES.some(sciCat => cat.includes(sciCat))) {
    return true
  }
  
  // Check subcategory
  if (SCIENCE_SUBCATEGORIES.some(sciSubcat => subcat.includes(sciSubcat))) {
    return true
  }
  
  // Additional checks for common science terms in categories
  const scienceTerms = ['bio', 'chem', 'phys', 'astro', 'geo', 'eco', 'molecular', 'cellular']
  return scienceTerms.some(term => cat.includes(term) || subcat.includes(term))
}

function mapToCategory(category?: string, subcategory?: string): string {
  const cat = (category || '').toLowerCase()
  const subcat = (subcategory || '').toLowerCase()
  
  // Biology
  if (cat.includes('biolog') || subcat.includes('bio') || 
      ['genetics', 'ecology', 'evolution', 'botany', 'zoology', 'anatomy', 'physiology'].some(term => 
        cat.includes(term) || subcat.includes(term))) {
    return 'science-mathematics.biology'
  }
  
  // Chemistry
  if (cat.includes('chemis') || 
      ['organic', 'inorganic', 'biochemistry', 'physical chemistry'].some(term => 
        cat.includes(term) || subcat.includes(term))) {
    return 'science-mathematics.chemistry'
  }
  
  // Physics
  if (cat.includes('physic') || 
      ['mechanics', 'electromagnetic', 'thermodynamic', 'quantum', 'relativity', 'particle'].some(term => 
        cat.includes(term) || subcat.includes(term))) {
    return 'science-mathematics.physics'
  }
  
  // Earth & Space
  if (['earth', 'space', 'geo', 'astro', 'meteor', 'ocean', 'climate'].some(term => 
        cat.includes(term) || subcat.includes(term))) {
    return 'science-mathematics.earth-space'
  }
  
  // Astronomy
  if (['astronomy', 'astroph', 'cosmo', 'stellar'].some(term => 
        cat.includes(term) || subcat.includes(term))) {
    return 'science-mathematics.earth-space.astronomy-cosmology'
  }
  
  // Default to general science
  return 'science-mathematics'
}

function mapDifficulty(difficulty?: any): Difficulty {
  const difficultyValue = extractValue(difficulty)
  if (!difficultyValue) return Difficulty.MEDIUM
  
  // Quiz bowl difficulty is typically 1-10 scale
  if (difficultyValue <= 3) return Difficulty.EASY
  if (difficultyValue <= 6) return Difficulty.MEDIUM  
  if (difficultyValue <= 8) return Difficulty.HARD
  return Difficulty.VERY_HARD
}

function cleanText(text?: string): string {
  if (!text) return ''
  
  return text
    // Remove HTML tags
    .replace(/<[^>]*>/g, '')
    // Remove special markers like (*)
    .replace(/\(\*\)/g, '')
    // Fix quotes
    .replace(/[""]/g, '"')
    .replace(/['']/g, "'")
    // Normalize whitespace
    .replace(/\s+/g, ' ')
    .trim()
}

function extractValue(value: any): any {
  // Handle MongoDB $numberInt format
  if (value && typeof value === 'object' && value.$numberInt) {
    return parseInt(value.$numberInt, 10)
  }
  return value
}

async function ensureCategories() {
  console.log('🔄 Ensuring science categories exist...')
  
  const categories = [
    { id: 'science-mathematics', name: 'Science & Mathematics', parentId: null },
    { id: 'science-mathematics.biology', name: 'Quiz Bowl Biology', parentId: 'science-mathematics' },
    { id: 'science-mathematics.chemistry', name: 'Quiz Bowl Chemistry', parentId: 'science-mathematics' },
    { id: 'science-mathematics.physics', name: 'Quiz Bowl Physics', parentId: 'science-mathematics' },
    { id: 'science-mathematics.earth-space', name: 'Quiz Bowl Earth & Space Science', parentId: 'science-mathematics' },
    { id: 'science-mathematics.earth-space.astronomy-cosmology', name: 'Quiz Bowl Astronomy & Cosmology', parentId: 'science-mathematics.earth-space' }
  ]
  
  for (const category of categories) {
    try {
      await prisma.category.upsert({
        where: { id: category.id },
        update: { name: category.name },
        create: category
      })
    } catch (error: any) {
      if (error.code !== 'P2002') {
        throw error
      }
      // Ignore unique constraint errors (category already exists)
    }
  }
  
  console.log('✅ Categories ready')
}

export async function importQuizBowlScienceQuestions(
  sourcePath: string,
  options: { 
    maxQuestions?: number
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
    // Ensure categories exist first
    await ensureCategories()
    console.log(`📂 Reading questions from: ${sourcePath}`)
    const fileContent = fs.readFileSync(sourcePath, 'utf-8')
    
    // Handle both JSON array format and JSON-lines format
    let questions: QuizBowlQuestion[] = []
    
    try {
      // Try to parse as JSON array first
      const parsed = JSON.parse(fileContent)
      questions = Array.isArray(parsed) ? parsed : [parsed]
    } catch {
      // If that fails, try JSON-lines format (one JSON object per line)
      questions = fileContent
        .split('\n')
        .filter(line => line.trim())
        .map(line => {
          try {
            return JSON.parse(line)
          } catch {
            return null
          }
        })
        .filter(Boolean)
    }
    
    stats.total = questions.length
    console.log(`📊 Found ${stats.total} total questions`)
    
    // Filter for science questions
    const scienceQuestions = questions.filter(q => 
      isScienceQuestion(q.category, q.subcategory)
    )
    stats.scienceQuestions = scienceQuestions.length
    console.log(`🧪 Found ${stats.scienceQuestions} science questions`)
    
    if (scienceQuestions.length === 0) {
      console.log('❌ No science questions found to import')
      return stats
    }
    
    // Apply max limit if specified
    let questionsToImport = scienceQuestions
    if (options.maxQuestions && questionsToImport.length > options.maxQuestions) {
      questionsToImport = questionsToImport.slice(0, options.maxQuestions)
      console.log(`📉 Limited to ${options.maxQuestions} questions`)
    }
    
    console.log(`📦 Importing ${questionsToImport.length} science questions...`)
    
    const createdQuestionIds: string[] = []
    
    // Import questions individually for better error handling
    for (let i = 0; i < questionsToImport.length; i++) {
      const sourceQuestion = questionsToImport[i]
      
      try {
        const categoryId = mapToCategory(sourceQuestion.category, sourceQuestion.subcategory)
        const questionText = cleanText(sourceQuestion.question_sanitized || sourceQuestion.question)
        const answerText = cleanText(sourceQuestion.answer_sanitized || sourceQuestion.answer)
        
        if (!questionText || !answerText) {
          stats.skipped++
          continue
        }
        
        const difficulty = mapDifficulty(sourceQuestion.difficulty)
        const questionType = QuestionType.TOSSUP // Most quiz bowl questions are tossups
        
        const question = await prisma.question.create({
          data: {
            categoryId,
            prompt: questionText,
            answer: answerText,
            explanation: null, // Quiz bowl questions typically don't have explanations
            difficulty,
            questionType,
            schoolLevel: SchoolLevel.HIGH_SCHOOL, // Most quiz bowl is high school level
            sourceSet: sourceQuestion.set?.name || 'quiz-bowl',
            year: extractValue(sourceQuestion.set?.year) || null,
            roundNumber: extractValue(sourceQuestion.packet?.number) || null,
            questionNumber: i + 1,
            metadata: {
              originalCategory: sourceQuestion.category,
              originalSubcategory: sourceQuestion.subcategory,
              originalDifficulty: extractValue(sourceQuestion.difficulty),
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
        
        // Progress indicator
        if ((i + 1) % 100 === 0) {
          console.log(`✅ Imported ${i + 1}/${questionsToImport.length} questions`)
        }
        
      } catch (error) {
        stats.errors++
        console.error(`❌ Error importing question ${i + 1}:`, error)
      }
    }
    
    // Create IRT difficulty records
    if (createdQuestionIds.length > 0) {
      console.log('📊 Creating difficulty records for IRT calibration...')
      
      const difficultyData = createdQuestionIds.map(questionId => ({
        questionId,
        irtDifficulty: 0.0,
        discriminationIndex: 1.0,
        guessingParameter: 0.0, // Tossups don't have guessing
        empiricalDifficulty: 0.5,
        responseCount: 0
      }))
      
      await prisma.questionDifficulty.createMany({
        data: difficultyData,
        skipDuplicates: true
      })
      
      console.log('✅ Created difficulty records for IRT')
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
    
    return stats
    
  } catch (error) {
    console.error('❌ Import failed:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

// CLI execution
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2)
  const sourcePath = args[0] || './Scibowl_Questions-master/tossups.json'
  const maxQuestions = args.find(a => a.startsWith('--max='))?.split('=')[1]
  
  console.log('🚀 Quiz Bowl Science Question Importer')
  console.log('=====================================')
  console.log(`Source: ${sourcePath}`)
  if (maxQuestions) console.log(`Max questions: ${maxQuestions}`)
  console.log('=====================================\n')
  
  importQuizBowlScienceQuestions(sourcePath, {
    maxQuestions: maxQuestions ? parseInt(maxQuestions) : undefined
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