import { PrismaClient } from '@prisma/client'
import { topicHierarchy, type Topic } from '../../src/data/topics'

const prisma = new PrismaClient()

interface CategorySeed {
  id: string
  name: string
  description?: string
  parentId?: string
  topicPath: string
}

async function seedCategories() {
  console.log('🌱 Starting category seeding...')
  
  const categoriesToCreate: CategorySeed[] = []
  
  // Function to recursively process topics and build category seeds
  function processTopics(topics: Topic[], parentId?: string, pathPrefix: string = '') {
    topics.forEach((topic) => {
      const topicPath = pathPrefix ? `${pathPrefix}.${topic.id}` : topic.id
      
      categoriesToCreate.push({
        id: topic.id,
        name: topic.name,
        description: topic.description,
        parentId,
        topicPath
      })
      
      // Process children recursively
      if (topic.children && topic.children.length > 0) {
        processTopics(topic.children, topic.id, topicPath)
      }
    })
  }
  
  // Process all topics
  processTopics(topicHierarchy)
  
  console.log(`📊 Preparing to create ${categoriesToCreate.length} categories...`)
  
  // Create categories in order (parents first)
  for (const category of categoriesToCreate) {
    try {
      await prisma.category.upsert({
        where: { id: category.id },
        update: {
          name: category.name,
          description: category.description,
          parentId: category.parentId,
          topicPath: category.topicPath
        },
        create: {
          id: category.id,
          name: category.name,
          description: category.description,
          parentId: category.parentId,
          topicPath: category.topicPath
        }
      })
      
      console.log(`✅ Created/updated category: ${category.name} (${category.topicPath})`)
    } catch (error) {
      console.error(`❌ Failed to create category ${category.name}:`, error)
    }
  }
  
  console.log('🎉 Category seeding completed!')
}

export { seedCategories }

// Run directly if this file is executed
if (import.meta.url === `file://${process.argv[1]}`) {
  seedCategories()
    .catch((error) => {
      console.error('Seeding failed:', error)
      process.exit(1)
    })
    .finally(async () => {
      await prisma.$disconnect()
    })
}