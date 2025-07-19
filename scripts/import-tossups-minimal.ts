import fs from 'fs';
import path from 'path';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface TossupData {
  _id: { $oid: string };
  question: string;
  answer: string;
  category: string;
  subcategory: string;
  difficulty: number | { $numberInt: number };
  set: {
    name: string;
    year: number | { $numberInt: number };
  };
  packet: {
    name: string;
    number: number | { $numberInt: number };
  };
  number: number | { $numberInt: number };
  question_sanitized?: string;
  answer_sanitized?: string;
}

function mapDifficulty(difficulty: number): 'EASY' | 'MEDIUM' | 'HARD' | 'VERY_HARD' {
  if (difficulty <= 3) return 'EASY';
  if (difficulty <= 6) return 'MEDIUM';
  if (difficulty <= 8) return 'HARD';
  return 'VERY_HARD';
}

function sanitizeHtml(html: string): string {
  return html
    .replace(/<\/?b>/g, '')
    .replace(/<\/?i>/g, '')
    .replace(/<\/?u>/g, '')
    .replace(/<\*\?>/g, '')
    .replace(/\(\*\)/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .trim();
}

function extractNumberValue(value: number | string | { $numberInt: number } | undefined): number | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'string') {
    const parsed = parseInt(value, 10);
    return isNaN(parsed) ? null : parsed;
  }
  if (typeof value === 'object' && '$numberInt' in value) {
    return value.$numberInt;
  }
  return null;
}

async function importMinimalTossups() {
  try {
    console.log('Starting MINIMAL tossup import (first 10 questions)...');
    
    const tossupFilePath = path.join(process.cwd(), 'Scibowl_Questions-master', 'tossups.json');
    
    if (!fs.existsSync(tossupFilePath)) {
      throw new Error(`Tossup file not found at ${tossupFilePath}`);
    }

    console.log('Reading tossup file...');
    const fileContent = fs.readFileSync(tossupFilePath, 'utf8');
    
    // Handle JSONL format (each line is a JSON object) - only first 10 lines
    const lines = fileContent.trim().split('\n').slice(0, 10);
    const tossupData: TossupData[] = lines.map(line => {
      try {
        return JSON.parse(line);
      } catch (error) {
        console.error('Error parsing line:', line.substring(0, 100), error);
        return null;
      }
    }).filter(Boolean);

    console.log(`Found ${tossupData.length} tossup questions for testing`);

    // Create or find a simple category first
    console.log('Finding or creating test category...');
    let category = await prisma.category.findFirst({
      where: {
        name: 'Test Category'
      }
    });
    
    if (!category) {
      category = await prisma.category.create({
        data: {
          name: 'Test Category',
          description: 'Category for testing imports',
          topicPath: 'test-category'
        }
      });
    }

    let processed = 0;
    let errors = 0;

    for (const tossup of tossupData) {
      try {
        console.log(`Processing question ${processed + 1}...`);
        
        // Create the question with minimal data
        const questionData = {
          prompt: sanitizeHtml(tossup.question_sanitized || tossup.question),
          answer: sanitizeHtml(tossup.answer_sanitized || tossup.answer),
          categoryId: category.id,
          difficulty: mapDifficulty(extractNumberValue(tossup.difficulty)),
          questionType: 'TOSSUP' as const,
          sourceSet: tossup.set.name,
          year: extractNumberValue(tossup.set.year),
          roundNumber: extractNumberValue(tossup.packet.number),
          questionNumber: extractNumberValue(tossup.number),
          metadata: {
            originalId: tossup._id.$oid,
            category: tossup.category,
            subcategory: tossup.subcategory
          }
        };

        const question = await prisma.question.create({
          data: questionData
        });

        console.log(`✅ Created question: ${question.id}`);
        processed++;

      } catch (error) {
        console.error(`❌ Error processing question ${tossup._id.$oid}:`, error);
        errors++;
      }
    }

    console.log(`\nMINIMAL Tossup import completed:`);
    console.log(`- Processed: ${processed}`);
    console.log(`- Errors: ${errors}`);

  } catch (error) {
    console.error('Error during minimal tossup import:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  importMinimalTossups().catch(console.error);
}

export { importMinimalTossups };