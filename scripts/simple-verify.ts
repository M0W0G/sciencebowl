import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function simpleVerify() {
  try {
    // Basic count
    const count = await prisma.question.count();
    console.log(`Total questions: ${count}`);
    
    // Get a few sample questions
    const samples = await prisma.question.findMany({
      take: 5,
      include: { category: true }
    });
    
    console.log('\nSample questions:');
    samples.forEach((q, i) => {
      console.log(`${i + 1}. ${q.questionType} - ${q.category.name}`);
      console.log(`   ${q.prompt?.substring(0, 100) || 'No prompt'}...`);
    });
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

simpleVerify();