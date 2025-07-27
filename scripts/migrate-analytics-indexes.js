#!/usr/bin/env node

/**
 * Migration script to add analytics date filtering indexes
 * Run this to optimize database performance for analytics queries
 */

const { PrismaClient } = require('@prisma/client')
const fs = require('fs')
const path = require('path')

const prisma = new PrismaClient()

async function applyAnalyticsIndexes() {
  try {
    console.log('🔄 Applying analytics date filtering indexes...')
    
    const migrationSQL = fs.readFileSync(
      path.join(__dirname, '../prisma/migrations/add_date_filtering_indexes.sql'),
      'utf-8'
    )
    
    // Split by semicolon and execute each statement
    const statements = migrationSQL
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0 && !s.startsWith('--'))
    
    for (const statement of statements) {
      console.log(`Executing: ${statement.substring(0, 50)}...`)
      await prisma.$executeRawUnsafe(statement)
    }
    
    console.log('✅ Analytics indexes applied successfully!')
    console.log('\n📊 Database is now optimized for:')
    console.log('   • Fast date range filtering on practice sessions')
    console.log('   • Efficient category analytics queries')
    console.log('   • Quick user activity lookups')
    console.log('   • Optimized leaderboard calculations')
    
  } catch (error) {
    console.error('❌ Error applying analytics indexes:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

if (require.main === module) {
  applyAnalyticsIndexes()
    .then(() => process.exit(0))
    .catch(() => process.exit(1))
}

module.exports = { applyAnalyticsIndexes }