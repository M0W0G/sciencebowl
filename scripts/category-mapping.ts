// Maps quiz bowl categories to our seeded category structure
export const CATEGORY_MAPPING = {
  // Fine Arts mappings
  'Fine Arts': {
    'Auditory Fine Arts': 'arts.music',
    'Visual Fine Arts': 'arts.visual-arts',
    'Other Fine Arts': 'arts.theater-film',
    'Music': 'arts.music',
    'Opera': 'arts.theater-film',
    'Dance': 'arts.theater-film',
    'Architecture': 'arts.visual-arts.architecture',
    'Painting': 'arts.visual-arts.painting',
    'Sculpture': 'arts.visual-arts.sculpture'
  },
  
  // Literature mappings
  'Literature': {
    'European Literature': 'literature.national-traditions.british', // or create european
    'American Literature': 'literature.national-traditions.american',
    'British Literature': 'literature.national-traditions.british',
    'World Literature': 'literature.national-traditions',
    'Poetry': 'literature.forms-genres.poetry',
    'Drama': 'literature.forms-genres.drama',
    'Long Fiction': 'literature.forms-genres.novel',
    'Short Fiction': 'literature.forms-genres.short-story'
  },
  
  // History mappings
  'History': {
    'American History': 'history.us-history',
    'World History': 'history.regional-histories',
    'European History': 'history.regional-histories.european',
    'Ancient History': 'history.ancient',
    'Modern History': 'history.modern',
    'Classical History': 'history.ancient'
  },
  
  // Science mappings
  'Science': {
    'Biology': 'science-mathematics.biology',
    'Chemistry': 'science-mathematics.chemistry',
    'Physics': 'science-mathematics.physics',
    'Earth Science': 'science-mathematics.earth-space',
    'Astronomy': 'science-mathematics.earth-space.astronomy-cosmology',
    'Mathematics': 'science-mathematics.mathematics',
    'Computer Science': 'science-mathematics.computer-science',
    'Medicine': 'science-mathematics.biology.physiology-anatomy'
  },
  
  // Social Science mappings
  'Social Science': {
    'Psychology': 'social-sciences.psychology',
    'Economics': 'social-sciences.economics',
    'Political Science': 'social-sciences.political-science',
    'Anthropology': 'social-sciences.anthropology',
    'Sociology': 'social-sciences.sociology',
    'Other Social Science': 'social-sciences'
  },
  
  // Mythology mappings
  'Mythology': {
    'Mythology': 'religion-mythology.mythological-traditions',
    'Greek Mythology': 'religion-mythology.mythological-traditions.greek-roman',
    'Norse Mythology': 'religion-mythology.mythological-traditions.norse',
    'Egyptian Mythology': 'religion-mythology.mythological-traditions.egyptian'
  },
  
  // Religion mappings
  'Religion': {
    'Religion': 'religion-mythology.world-religions',
    'Christianity': 'religion-mythology.world-religions.christianity',
    'Islam': 'religion-mythology.world-religions.islam',
    'Judaism': 'religion-mythology.world-religions.judaism',
    'Hinduism': 'religion-mythology.world-religions.hinduism',
    'Buddhism': 'religion-mythology.world-religions.buddhism'
  },
  
  // Philosophy mappings
  'Philosophy': {
    'Philosophy': 'philosophy',
    'Ancient Philosophy': 'philosophy.ancient',
    'Modern Philosophy': 'philosophy.modern',
    'Ethics': 'philosophy.branches.ethics',
    'Logic': 'philosophy.branches.logic'
  },
  
  // Geography mappings
  'Geography': {
    'Geography': 'geography',
    'Physical Geography': 'geography.physical-geography',
    'Human Geography': 'geography.human-geography',
    'World Geography': 'geography.regional'
  }
};

// Get the topic path for a category/subcategory combination
export function getCategoryPath(category: string, subcategory: string): string | null {
  const categoryMap = CATEGORY_MAPPING[category as keyof typeof CATEGORY_MAPPING];
  if (!categoryMap) {
    console.warn(`Unknown category: ${category}`);
    return null;
  }
  
  const subcategoryPath = categoryMap[subcategory as keyof typeof categoryMap];
  if (!subcategoryPath) {
    console.warn(`Unknown subcategory: ${category}/${subcategory}`);
    // Try to use the main category path
    return Object.values(categoryMap)[0] || null;
  }
  
  return subcategoryPath;
}

// Fallback function to find or create categories if mapping fails
export async function findOrCreateFallbackCategory(
  prisma: any,
  category: string, 
  subcategory: string
): Promise<string> {
  // First try to find by name
  const existingCategory = await prisma.category.findFirst({
    where: { name: subcategory }
  });
  
  if (existingCategory) {
    return existingCategory.id;
  }
  
  // Try to find main category
  const mainCategory = await prisma.category.findFirst({
    where: { name: category }
  });
  
  if (mainCategory) {
    return mainCategory.id;
  }
  
  // Create new category as fallback
  console.log(`Creating fallback category: ${category}/${subcategory}`);
  try {
    const newCategory = await prisma.category.create({
      data: {
        name: `${category} - ${subcategory}`,
        description: `Quiz bowl category: ${category}/${subcategory}`,
        topicPath: `quiz-bowl.${category.toLowerCase().replace(/\s+/g, '-')}.${subcategory.toLowerCase().replace(/\s+/g, '-')}`
      }
    });
    return newCategory.id;
  } catch (error) {
    console.error(`Failed to create fallback category: ${error}`);
    // Return a default category (Arts) as last resort
    const defaultCategory = await prisma.category.findFirst({
      where: { topicPath: 'arts' }
    });
    return defaultCategory?.id || 'arts';
  }
}