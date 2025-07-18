import { importTossups } from './import-tossups';
import { importBonuses } from './import-bonuses';

async function importAllQuestions() {
  console.log('Starting import of all quiz bowl questions...\n');
  
  try {
    // Import tossup questions
    console.log('=== IMPORTING TOSSUP QUESTIONS ===');
    await importTossups();
    
    console.log('\n=== IMPORTING BONUS QUESTIONS ===');
    await importBonuses();
    
    console.log('\n✅ All questions imported successfully!');
    
  } catch (error) {
    console.error('❌ Error during import:', error);
    process.exit(1);
  }
}

// Run if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  importAllQuestions().catch(console.error);
}

export { importAllQuestions };