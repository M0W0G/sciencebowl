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

function extractNumberValue(value: number | { $numberInt: number | string } | string): number {
  if (typeof value === 'object' && value.$numberInt !== undefined) {
    return typeof value.$numberInt === 'string' ? parseInt(value.$numberInt) : value.$numberInt;
  }
  return typeof value === 'string' ? parseInt(value) : value as number;
}

// Simple category cache to avoid repeated database calls
const categoryCache = new Map<string, string>();

async function findOrCreateCategory(categoryName: string, subcategoryName: string): Promise<string> {
  const cacheKey = `${categoryName}|${subcategoryName}`;
  
  // Check cache first
  if (categoryCache.has(cacheKey)) {
    return categoryCache.get(cacheKey)!;
  }
  
  try {
    // Look for existing subcategory first
    let subcategory = await prisma.category.findFirst({
      where: { 
        name: subcategoryName,
        parent: {
          name: categoryName
        }
      }
    });
    
    if (subcategory) {
      categoryCache.set(cacheKey, subcategory.id);
      return subcategory.id;
    }
    
    // Find or create main category
    let mainCategory = await prisma.category.findFirst({
      where: { name: categoryName, parentId: null }
    });
    
    if (!mainCategory) {
      mainCategory = await prisma.category.create({
        data: {
          name: categoryName,
          description: `${categoryName} questions from quiz bowl`,
          topicPath: categoryName.toLowerCase().replace(/\s+/g, '-')
        }
      });
      console.log(`Created main category: ${categoryName}`);
    }
    
    // Create subcategory
    subcategory = await prisma.category.create({
      data: {
        name: subcategoryName,
        description: `${subcategoryName} questions in ${categoryName}`,
        parentId: mainCategory.id,
        topicPath: `${mainCategory.topicPath}.${subcategoryName.toLowerCase().replace(/\s+/g, '-')}`
      }
    });
    
    console.log(`Created subcategory: ${categoryName}/${subcategoryName}`);
    categoryCache.set(cacheKey, subcategory.id);
    return subcategory.id;
    
  } catch (error) {
    console.error(`Error creating category ${categoryName}/${subcategoryName}:`, error);
    
    // Try to find any existing category with similar name as fallback
    const fallback = await prisma.category.findFirst({
      where: {
        OR: [
          { name: { contains: subcategoryName } },
          { name: { contains: categoryName } }
        ]
      }
    });
    
    if (fallback) {
      console.log(`Using fallback category: ${fallback.name}`);
      categoryCache.set(cacheKey, fallback.id);
      return fallback.id;
    }
    
    throw error;
  }
}

async function importTossupsSimple(maxQuestions: number = 300) {
  try {
    console.log(`Starting SIMPLE tossup import (max ${maxQuestions} questions)...`);
    
    const tossupFilePath = path.join(process.cwd(), 'Scibowl_Questions-master', 'tossups.json');
    
    if (!fs.existsSync(tossupFilePath)) {
      throw new Error(`Tossup file not found at ${tossupFilePath}`);
    }

    console.log('Reading tossup file...');
    const fileContent = fs.readFileSync(tossupFilePath, 'utf8');
    
    // Handle JSONL format (each line is a JSON object)
    const lines = fileContent.trim().split('\n').slice(0, maxQuestions);
    const tossupData: TossupData[] = lines.map(line => {
      try {
        return JSON.parse(line);
      } catch (error) {
        console.error('Error parsing line:', line.substring(0, 100), error);
        return null;
      }
    }).filter(Boolean);

    console.log(`Found ${tossupData.length} tossup questions for processing`);

    let processed = 0;
    let skipped = 0;
    let errors = 0;
    const categoryStats = new Map<string, number>();

    for (const tossup of tossupData) {
      try {
        // Check if question already exists (check by original ID for accuracy)
        const existingQuestion = await prisma.question.findFirst({
          where: {
            metadata: {
              path: ['originalId'],
              equals: tossup._id.$oid
            }
          }
        });

        if (existingQuestion) {
          skipped++;
          continue;
        }

        // Find or create category
        const categoryId = await findOrCreateCategory(tossup.category, tossup.subcategory);
        
        // Track category usage
        const categoryKey = `${tossup.category}/${tossup.subcategory}`;
        categoryStats.set(categoryKey, (categoryStats.get(categoryKey) || 0) + 1);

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
            originalCategory: tossup.category,
            originalSubcategory: tossup.subcategory,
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

        if (processed % 25 === 0) {
          console.log(`Processed ${processed} tossup questions...`);
        }

      } catch (error) {
        console.error(`Error processing tossup question ${tossup._id.$oid}:`, error);
        errors++;
      }
    }

    console.log(`\nSIMPLE Tossup import completed:`);
    console.log(`- Processed: ${processed}`);
    console.log(`- Skipped (duplicates): ${skipped}`);
    console.log(`- Errors: ${errors}`);
    
    console.log('\nTop 10 categories found:');
    Array.from(categoryStats.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .forEach(([category, count]) => {
        console.log(`  ${category}: ${count} questions`);
      });

  } catch (error) {
    console.error('Error during simple tossup import:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  const maxQuestions = process.argv[2] ? parseInt(process.argv[2]) : 300;
  importTossupsSimple(maxQuestions).catch(console.error);
}

export { importTossupsSimple };