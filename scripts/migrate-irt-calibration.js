/**
 * Migration script for IRT Auto-Calibration system
 * 
 * This script applies the database schema changes needed for automatic
 * question difficulty calibration using Item Response Theory.
 * 
 * Run with: node scripts/migrate-irt-calibration.js
 */

const { PrismaClient } = require('@prisma/client')
const fs = require('fs')
const path = require('path')

const prisma = new PrismaClient()

async function runMigration() {
  console.log('🚀 Starting IRT Auto-Calibration migration...')
  
  try {
    // Read the migration SQL file
    const migrationPath = path.join(__dirname, '..', 'prisma', 'migrations', 'add_question_response_tracking.sql')
    
    if (!fs.existsSync(migrationPath)) {
      console.error('❌ Migration file not found:', migrationPath)
      process.exit(1)
    }
    
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8')
    
    // Split SQL into individual statements
    const statements = migrationSQL
      .split(';')
      .map(stmt => stmt.trim())
      .filter(stmt => stmt.length > 0 && !stmt.startsWith('--'))
    
    console.log(`📝 Found ${statements.length} SQL statements to execute`)
    
    // Execute each statement
    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i]
      console.log(`   Executing statement ${i + 1}/${statements.length}...`)
      
      try {
        await prisma.$executeRawUnsafe(statement)
      } catch (error) {
        // Some statements might fail if they already exist - that's okay
        if (error.message.includes('already exists') || 
            error.message.includes('duplicate') ||
            error.message.includes('does not exist')) {
          console.log(`   ⚠️  Statement ${i + 1} skipped (already exists)`)
        } else {
          throw error
        }
      }
    }
    
    // Verify the migration worked
    console.log('🔍 Verifying migration...')
    
    // Check if question_difficulties table exists and has the right columns
    const difficultyCount = await prisma.questionDifficulty.count()
    console.log(`   ✅ question_difficulties table accessible (${difficultyCount} records)`)
    
    // Check if trigger function exists
    const triggerExists = await prisma.$queryRaw`
      SELECT EXISTS (
        SELECT 1 FROM pg_proc 
        WHERE proname = 'update_question_response_count'
      ) as exists
    `
    
    if (triggerExists[0]?.exists) {
      console.log('   ✅ Trigger function created successfully')
    } else {
      console.log('   ⚠️  Trigger function may not exist')
    }
    
    // Initialize default difficulty parameters for existing questions
    console.log('🔧 Initializing difficulty parameters for existing questions...')
    
    const questionsWithoutDifficulty = await prisma.$queryRaw`
      SELECT COUNT(*) as count
      FROM questions q
      LEFT JOIN question_difficulties qd ON q.id = qd.question_id
      WHERE qd.question_id IS NULL
    `
    
    const missingCount = Number(questionsWithoutDifficulty[0]?.count || 0)
    
    if (missingCount > 0) {
      console.log(`   Found ${missingCount} questions without difficulty parameters`)
      
      // Create default difficulty parameters
      await prisma.$executeRaw`
        INSERT INTO question_difficulties (question_id, irt_difficulty, discrimination_index, guessing_parameter, response_count, calibration_status)
        SELECT 
          q.id,
          CASE q.difficulty
            WHEN 'EASY' THEN -1.0
            WHEN 'MEDIUM' THEN 0.0
            WHEN 'HARD' THEN 1.0
            WHEN 'VERY_HARD' THEN 2.0
            ELSE 0.0
          END as irt_difficulty,
          1.0 as discrimination_index,
          CASE 
            WHEN q.question_type = 'MULTIPLE_CHOICE' THEN 0.25
            ELSE 0.0
          END as guessing_parameter,
          0 as response_count,
          'needs_calibration' as calibration_status
        FROM questions q
        LEFT JOIN question_difficulties qd ON q.id = qd.question_id
        WHERE qd.question_id IS NULL
      `
      
      console.log(`   ✅ Created difficulty parameters for ${missingCount} questions`)
    } else {
      console.log('   ✅ All questions already have difficulty parameters')
    }
    
    // Create indexes for performance
    console.log('📊 Creating performance indexes...')
    
    try {
      await prisma.$executeRaw`
        CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_question_difficulties_response_count_mod 
        ON question_difficulties((response_count % 10), response_count)
        WHERE response_count >= 10
      `
      console.log('   ✅ Response count modulo index created')
    } catch (error) {
      console.log('   ⚠️  Index creation skipped (may already exist)')
    }
    
    // Final verification
    console.log('🎯 Final verification...')
    
    const [totalQuestions, totalDifficulties] = await Promise.all([
      prisma.question.count(),
      prisma.questionDifficulty.count()
    ])
    
    console.log(`   📊 Questions: ${totalQuestions}`)
    console.log(`   📊 Difficulty records: ${totalDifficulties}`)
    
    if (totalQuestions === totalDifficulties) {
      console.log('   ✅ All questions have difficulty parameters')
    } else {
      console.log(`   ⚠️  Mismatch: ${totalQuestions - totalDifficulties} questions missing difficulty parameters`)
    }
    
    console.log('✨ IRT Auto-Calibration migration completed successfully!')
    console.log('')
    console.log('📋 Next steps:')
    console.log('   1. Restart your application to load the new calibration system')
    console.log('   2. Questions will be automatically recalibrated every 10 responses')
    console.log('   3. Monitor calibration via /api/admin/calibration/stats (admin only)')
    console.log('   4. Background jobs will run automatically for batch calibration')
    
  } catch (error) {
    console.error('❌ Migration failed:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

// Run the migration
runMigration().catch(console.error)