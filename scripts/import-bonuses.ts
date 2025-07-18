import fs from 'fs';
import path from 'path';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface BonusQuestion {
  _id: { $oid: string };
  leadin: string;
  parts: string[];
  answers: string[];
  values: number[];
  category: string;
  subcategory: string;
  alternate_subcategory?: string;
  difficulty: number;
  set: {
    _id: { $oid: string };
    name: string;
    year: number;
    standard: boolean;
  };
  packet: {
    _id: { $oid: string };
    name: string;
    number: number;
  };
  number: number;
  leadin_sanitized?: string;
  parts_sanitized?: string[];
  answers_sanitized?: string[];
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

async function findOrCreateCategory(categoryName: string, subcategoryName: string): Promise<string> {
  // First, find or create the main category
  let mainCategory = await prisma.category.findFirst({
    where: { name: categoryName, parentId: null }
  });

  if (!mainCategory) {
    mainCategory = await prisma.category.create({
      data: {
        name: categoryName,
        description: `${categoryName} questions`,
        topicPath: categoryName.toLowerCase().replace(/\s+/g, '-')
      }
    });
  }

  // Then, find or create the subcategory
  let subcategory = await prisma.category.findFirst({
    where: { 
      name: subcategoryName, 
      parentId: mainCategory.id 
    }
  });

  if (!subcategory) {
    subcategory = await prisma.category.create({
      data: {
        name: subcategoryName,
        description: `${subcategoryName} questions in ${categoryName}`,
        parentId: mainCategory.id,
        topicPath: `${mainCategory.topicPath}.${subcategoryName.toLowerCase().replace(/\s+/g, '-')}`
      }
    });
  }

  return subcategory.id;
}

async function importBonuses() {
  try {
    console.log('Starting bonus import...');
    
    const bonusFilePath = path.join(process.cwd(), 'Scibowl_Questions-master', 'bonuses.json');
    
    if (!fs.existsSync(bonusFilePath)) {
      throw new Error(`Bonus file not found at ${bonusFilePath}`);
    }

    console.log('Reading bonus file...');
    const fileContent = fs.readFileSync(bonusFilePath, 'utf8');
    
    // Handle JSONL format (each line is a JSON object)
    const lines = fileContent.trim().split('\n');
    const bonusData: BonusQuestion[] = lines.map(line => {
      try {
        return JSON.parse(line);
      } catch (error) {
        console.error('Error parsing line:', line.substring(0, 100), error);
        return null;
      }
    }).filter(Boolean);

    console.log(`Found ${bonusData.length} bonus questions`);

    let processed = 0;
    let skipped = 0;
    let errors = 0;

    for (const bonus of bonusData) {
      try {
        // Check if question already exists
        const existingQuestion = await prisma.question.findFirst({
          where: {
            prompt: sanitizeHtml(bonus.leadin_sanitized || bonus.leadin),
            questionType: 'BONUS'
          }
        });

        if (existingQuestion) {
          skipped++;
          continue;
        }

        // Find or create category
        const categoryId = await findOrCreateCategory(bonus.category, bonus.subcategory);

        // Create the main bonus question
        const question = await prisma.question.create({
          data: {
            prompt: sanitizeHtml(bonus.leadin_sanitized || bonus.leadin),
            answer: '', // Main answer field empty for bonus questions
            categoryId,
            difficulty: mapDifficulty(extractNumberValue(bonus.difficulty)),
            questionType: 'BONUS',
            schoolLevel: null, // Will be inferred or set based on set name
            sourceSet: bonus.set.name,
            year: extractNumberValue(bonus.set.year),
            roundNumber: extractNumberValue(bonus.packet.number),
            questionNumber: extractNumberValue(bonus.number),
            metadata: {
              originalId: bonus._id.$oid,
              alternateSubcategory: bonus.alternate_subcategory,
              setInfo: bonus.set,
              packetInfo: bonus.packet,
              originalDifficulty: bonus.difficulty,
              updatedAt: bonus.updatedAt?.$date?.$numberLong
            }
          }
        });

        // Create the bonus question parts
        const parts = bonus.parts_sanitized || bonus.parts;
        const answers = bonus.answers_sanitized || bonus.answers;
        const values = bonus.values || [10, 10, 10];

        for (let i = 0; i < parts.length; i++) {
          const pointValue = values[i] ? extractNumberValue(values[i]) : 10;
          
          await prisma.bonusQuestionPart.create({
            data: {
              questionId: question.id,
              partText: sanitizeHtml(parts[i]),
              answer: sanitizeHtml(answers[i]),
              pointValue,
              partNumber: i + 1
            }
          });
        }

        processed++;

        if (processed % 100 === 0) {
          console.log(`Processed ${processed} bonus questions...`);
        }

      } catch (error) {
        console.error(`Error processing bonus question ${bonus._id.$oid}:`, error);
        errors++;
      }
    }

    console.log(`\nBonus import completed:`);
    console.log(`- Processed: ${processed}`);
    console.log(`- Skipped (duplicates): ${skipped}`);
    console.log(`- Errors: ${errors}`);

  } catch (error) {
    console.error('Error during bonus import:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  importBonuses().catch(console.error);
}

export { importBonuses };