#!/usr/bin/env tsx

// Combined script to reset database and load test data
// This ensures we always have questions available after clearing the database

import { execSync } from 'child_process'

console.log('🔄 Resetting database and loading test data...\n')

try {
  console.log('1️⃣ Resetting database...')
  execSync('npx prisma migrate reset --force', { stdio: 'inherit' })
  
  console.log('\n2️⃣ Loading test questions...')
  execSync('npm run questions:import-tossups-simple', { stdio: 'inherit' })
  
  console.log('\n✅ Database reset and test data loaded successfully!')
  console.log('📊 300 test questions are now available for practice')
  console.log('🚀 You can now test the analytics system with real data')
  
} catch (error) {
  console.error('❌ Error during reset and seed:', error)
  process.exit(1)
}