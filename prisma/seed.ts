import { PrismaClient } from '@prisma/client'
import { seedCategories } from './seeds/categories'

const prisma = new PrismaClient()

async function main() {
  console.log('🚀 Starting database seeding...')
  
  try {
    // Step 1: Seed categories from our topic hierarchy
    console.log('\n📂 Step 1: Seeding categories...')
    await seedCategories()
    
    // Step 2: Log completion
    console.log('\n🎉 Database seeding completed successfully!')
    console.log('\n📋 Next steps:')
    console.log('1. Download Science Bowl questions from: https://github.com/arxenix/Scibowl_Questions')
    console.log('2. Run the import script:')
    console.log('   npx tsx scripts/import-questions.ts path/to/questions.json')
    console.log('3. Verify the data in your database')
    
    // Step 3: Display database stats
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