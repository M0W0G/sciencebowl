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
  alternate_subcategory?: string;
  difficulty: number | { $numberInt: number };
  set: {
    _id: { $oid: string };
    name: string;
    year: number | { $numberInt: number };
    standard: boolean;
  };
  packet: {
    _id: { $oid: string };
    name: string;
    number: number | { $numberInt: number };
  };
  number: number | { $numberInt: number };
  question_sanitized?: string;
  answer_sanitized?: string;
  updatedAt?: { $date: { $numberLong: string } };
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

function extractNumberValue(value: number | { $numberInt: number }): number {
  return typeof value === 'object' ? value.$numberInt : value;
}

async function findOrCreateCategory(categoryName: string, subcategoryName: string): Promise<string> {
  try {
    // First, find or create the main category
    let mainCategory = await prisma.category.findFirst({
      where: { name: categoryName, parentId: null }
    });

    if (!mainCategory) {
      try {
        mainCategory = await prisma.category.create({
          data: {
            name: categoryName,
            description: `${categoryName} questions`,
            topicPath: categoryName.toLowerCase().replace(/\s+/g, '-')
          }
        });
      } catch (error) {
        // If creation fails due to unique constraint, try to find it again
        mainCategory = await prisma.category.findFirst({
          where: { name: categoryName, parentId: null }
        });
        if (!mainCategory) throw error;
      }
    }

    // Then, find or create the subcategory
    let subcategory = await prisma.category.findFirst({
      where: { 
        name: subcategoryName, 
        parentId: mainCategory.id 
      }
    });

    if (!subcategory) {
      try {
        subcategory = await prisma.category.create({
          data: {
            name: subcategoryName,
            description: `${subcategoryName} questions in ${categoryName}`,
            parentId: mainCategory.id,
            topicPath: `${mainCategory.topicPath}.${subcategoryName.toLowerCase().replace(/\s+/g, '-')}`
          }
        });
      } catch (error) {
        // If creation fails due to unique constraint, try to find it again
        subcategory = await prisma.category.findFirst({
          where: { 
            name: subcategoryName, 
            parentId: mainCategory.id 
          }
        });
        if (!subcategory) throw error;
      }
    }

    return subcategory.id;
  } catch (error) {
    console.error(`Error finding/creating category ${categoryName}/${subcategoryName}:`, error);
    throw error;
  }
}

async function importTossupsTest() {
  try {
    console.log('Starting TEST tossup import (first 300 questions)...');
    
    const tossupFilePath = path.join(process.cwd(), 'Scibowl_Questions-master', 'tossups.json');
    
    if (!fs.existsSync(tossupFilePath)) {
      throw new Error(`Tossup file not found at ${tossupFilePath}`);
    }

    console.log('Reading tossup file...');
    const fileContent = fs.readFileSync(tossupFilePath, 'utf8');
    
    // Handle JSONL format (each line is a JSON object)
    const lines = fileContent.trim().split('\n').slice(0, 300); // Only first 300 lines
    const tossupData: TossupData[] = lines.map(line => {
      try {
        return JSON.parse(line);
      } catch (error) {
        console.error('Error parsing line:', line.substring(0, 100), error);
        return null;
      }
    }).filter(Boolean);

    console.log(`Found ${tossupData.length} tossup questions for testing`);

    let processed = 0;
    let skipped = 0;
    let errors = 0;

    for (const tossup of tossupData) {
      try {
        // Check if question already exists
        const existingQuestion = await prisma.question.findFirst({
          where: {
            prompt: sanitizeHtml(tossup.question_sanitized || tossup.question),
            questionType: 'TOSSUP'
          }
        });

        if (existingQuestion) {
          skipped++;
          continue;
        }

        // Find or create category
        const categoryId = await findOrCreateCategory(tossup.category, tossup.subcategory);

        // Create the question
        const questionData = {
          prompt: sanitizeHtml(tossup.question_sanitized || tossup.question),
          answer: sanitizeHtml(tossup.answer_sanitized || tossup.answer),
          categoryId,
          difficulty: mapDifficulty(extractNumberValue(tossup.difficulty)),
          questionType: 'TOSSUP' as const,
          schoolLevel: null,
          sourceSet: tossup.set.name,
          year: extractNumberValue(tossup.set.year),
          roundNumber: extractNumberValue(tossup.packet.number),
          questionNumber: extractNumberValue(tossup.number),
          metadata: {
            originalId: tossup._id.$oid,
            alternateSubcategory: tossup.alternate_subcategory,
            setInfo: tossup.set,
            packetInfo: tossup.packet,
            originalDifficulty: extractNumberValue(tossup.difficulty),
            updatedAt: tossup.updatedAt?.$date?.$numberLong
          }
        };

        await prisma.question.create({
          data: questionData
        });

        processed++;

        if (processed % 50 === 0) {
          console.log(`Processed ${processed} tossup questions...`);
        }

      } catch (error) {
        console.error(`Error processing tossup question ${tossup._id.$oid}:`, error);
        errors++;
      }
    }

    console.log(`\nTEST Tossup import completed:`);
    console.log(`- Processed: ${processed}`);
    console.log(`- Skipped (duplicates): ${skipped}`);
    console.log(`- Errors: ${errors}`);

  } catch (error) {
    console.error('Error during test tossup import:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  importTossupsTest().catch(console.error);
}

export { importTossupsTest };