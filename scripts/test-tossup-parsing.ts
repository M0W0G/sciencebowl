import fs from 'fs';
import path from 'path';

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

function extractNumberValue(value: number | { $numberInt: number }): number {
  return typeof value === 'object' ? value.$numberInt : value;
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

async function testTossupParsing() {
  try {
    console.log('Testing tossup JSON parsing...');
    
    const tossupFilePath = path.join(process.cwd(), 'Scibowl_Questions-master', 'tossups.json');
    
    if (!fs.existsSync(tossupFilePath)) {
      throw new Error(`Tossup file not found at ${tossupFilePath}`);
    }

    console.log('Reading tossup file...');
    const fileContent = fs.readFileSync(tossupFilePath, 'utf8');
    
    // Handle JSONL format (each line is a JSON object) - only first 5 lines
    const lines = fileContent.trim().split('\n').slice(0, 5);
    const tossupData: TossupData[] = lines.map(line => {
      try {
        return JSON.parse(line);
      } catch (error) {
        console.error('Error parsing line:', line.substring(0, 100), error);
        return null;
      }
    }).filter(Boolean);

    console.log(`\nSuccessfully parsed ${tossupData.length} tossup questions`);
    
    // Show details of first question
    const firstQuestion = tossupData[0];
    console.log('\n=== FIRST QUESTION DETAILS ===');
    console.log('ID:', firstQuestion._id.$oid);
    console.log('Category:', firstQuestion.category);
    console.log('Subcategory:', firstQuestion.subcategory);
    console.log('Difficulty:', extractNumberValue(firstQuestion.difficulty));
    console.log('Set:', firstQuestion.set.name);
    console.log('Year:', extractNumberValue(firstQuestion.set.year));
    console.log('Round:', extractNumberValue(firstQuestion.packet.number));
    console.log('Question #:', extractNumberValue(firstQuestion.number));
    console.log('Question Preview:', sanitizeHtml(firstQuestion.question_sanitized || firstQuestion.question).substring(0, 200) + '...');
    console.log('Answer:', sanitizeHtml(firstQuestion.answer_sanitized || firstQuestion.answer));
    
    // Test all questions for data integrity
    console.log('\n=== TESTING ALL QUESTIONS ===');
    for (let i = 0; i < tossupData.length; i++) {
      const q = tossupData[i];
      console.log(`Question ${i + 1}:`);
      console.log(`  - Category: ${q.category}/${q.subcategory}`);
      console.log(`  - Year: ${extractNumberValue(q.set.year)}`);
      console.log(`  - Difficulty: ${extractNumberValue(q.difficulty)}`);
      console.log(`  - Question length: ${q.question.length} chars`);
      console.log(`  - Answer length: ${q.answer.length} chars`);
    }
    
    console.log('\n✅ All questions parsed successfully!');
    
    // Show categories found
    const categories = new Set(tossupData.map(q => q.category));
    const subcategories = new Set(tossupData.map(q => `${q.category}/${q.subcategory}`));
    console.log('\n=== CATEGORIES FOUND ===');
    console.log('Main categories:', Array.from(categories));
    console.log('Subcategories:', Array.from(subcategories));

  } catch (error) {
    console.error('Error during parsing test:', error);
    throw error;
  }
}

// Run if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  testTossupParsing().catch(console.error);
}

export { testTossupParsing };