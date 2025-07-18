import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function verifyImport() {
  try {
    console.log('🔍 Verifying import results...\n');
    
    // Count total questions
    const totalQuestions = await prisma.question.count();
    console.log(`📊 Total questions in database: ${totalQuestions}`);
    
    // Count by question type
    const tossupCount = await prisma.question.count({
      where: { questionType: 'TOSSUP' }
    });
    const bonusCount = await prisma.question.count({
      where: { questionType: 'BONUS' }
    });
    
    console.log(`🎯 Tossup questions: ${tossupCount}`);
    console.log(`🎯 Bonus questions: ${bonusCount}`);
    
    // Count by difficulty using findMany to avoid groupBy issue
    const easyCount = await prisma.question.count({ where: { difficulty: 'EASY' } });
    const mediumCount = await prisma.question.count({ where: { difficulty: 'MEDIUM' } });
    const hardCount = await prisma.question.count({ where: { difficulty: 'HARD' } });
    const veryHardCount = await prisma.question.count({ where: { difficulty: 'VERY_HARD' } });
    
    console.log('\n📈 Difficulty distribution:');
    console.log(`  EASY: ${easyCount} questions`);
    console.log(`  MEDIUM: ${mediumCount} questions`);
    console.log(`  HARD: ${hardCount} questions`);
    console.log(`  VERY_HARD: ${veryHardCount} questions`);
    
    // Get top categories by finding unique category IDs and counting
    const questions = await prisma.question.findMany({
      select: { categoryId: true },
      take: 1000 // Limit to avoid memory issues
    });
    
    const categoryCountMap = new Map<string, number>();
    questions.forEach(q => {
      categoryCountMap.set(q.categoryId, (categoryCountMap.get(q.categoryId) || 0) + 1);
    });
    
    const topCategories = Array.from(categoryCountMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);
    
    console.log('\n🏷️ Top 10 categories by question count:');
    for (const [categoryId, count] of topCategories) {
      const category = await prisma.category.findUnique({
        where: { id: categoryId },
        select: { name: true, topicPath: true }
      });
      console.log(`  ${category?.name || 'Unknown'}: ${count} questions`);
    }
    
    // Sample questions
    const sampleQuestions = await prisma.question.findMany({
      take: 3,
      include: {
        category: {
          select: { name: true, topicPath: true }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });
    
    console.log('\n📝 Sample questions:');
    sampleQuestions.forEach((q, i) => {
      console.log(`\n${i + 1}. Type: ${q.questionType}`);
      console.log(`   Category: ${q.category.name}`);
      console.log(`   Difficulty: ${q.difficulty}`);
      console.log(`   Question: ${q.prompt?.substring(0, 100) || 'No prompt'}...`);
      console.log(`   Answer: ${q.answer?.substring(0, 50) || 'No answer'}...`);
      if (q.metadata) {
        const metadata = q.metadata as any;
        console.log(`   Original Category: ${metadata.originalCategory}/${metadata.originalSubcategory}`);
      }
    });
    
    // Check for questions with images
    const questionsWithImages = await prisma.question.count({
      where: {
        OR: [
          { questionImageUrl: { not: null } },
          { answerImageUrl: { not: null } }
        ]
      }
    });
    
    console.log(`\n🖼️ Questions with images: ${questionsWithImages}`);
    
    // Check metadata structure
    const questionWithMetadata = await prisma.question.findFirst({
      where: { 
        metadata: { 
          not: {} 
        }
      },
      select: { metadata: true }
    });
    
    if (questionWithMetadata) {
      console.log('\n📊 Sample metadata structure:');
      console.log(JSON.stringify(questionWithMetadata.metadata, null, 2));
    }
    
    console.log('\n✅ Import verification completed!');
    
  } catch (error) {
    console.error('❌ Error during verification:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// Run if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  verifyImport().catch(console.error);
}

export { verifyImport };