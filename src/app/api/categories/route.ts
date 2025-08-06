import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    // Get only science-related categories with questions
    const categories = await prisma.category.findMany({
      where: {
        AND: [
          {
            OR: [
              { id: 'science-mathematics' },
              { parentId: 'science-mathematics' },
              { id: { startsWith: 'science-mathematics.' } },
              { parentId: { startsWith: 'science-mathematics.' } }
            ]
          },
          // Only include categories that have questions or are the main parent
          {
            OR: [
              { id: 'science-mathematics' }, // Always include the main parent
              { questions: { some: {} } } // Include categories with questions
            ]
          }
        ]
      },
      select: {
        id: true,
        name: true,
        description: true,
        parentId: true,
        topicPath: true,
        _count: {
          select: {
            questions: true
          }
        }
      },
      orderBy: [
        { parentId: 'asc' }, // Parents first
        { name: 'asc' }
      ]
    });

    // Build the hierarchy from flat data, prioritizing Quiz Bowl categories
    const categoryMap = new Map();
    const rootCategories: any[] = [];

    // First pass: create all category objects
    categories.forEach(cat => {
      let displayName = cat.name;
      let description = cat.description;
      
      // Improve Quiz Bowl category names and add descriptions
      if (cat.id === 'science-mathematics.biology') {
        displayName = 'Biology';
        description = 'Quiz Bowl Biology questions covering genetics, ecology, cell biology, and more';
      } else if (cat.id === 'science-mathematics.chemistry') {
        displayName = 'Chemistry';
        description = 'Quiz Bowl Chemistry questions covering organic, inorganic, and physical chemistry';
      } else if (cat.id === 'science-mathematics.physics') {
        displayName = 'Physics';  
        description = 'Quiz Bowl Physics questions covering mechanics, thermodynamics, and quantum physics';
      } else if (cat.id === 'science-mathematics.earth-space') {
        displayName = 'Earth & Space Science';
        description = 'Quiz Bowl Earth Science and Space Science questions';
      } else if (cat.id === 'science-mathematics.earth-space.astronomy-cosmology') {
        displayName = 'Astronomy & Cosmology';
        description = 'Advanced astronomy and cosmology questions';
      } else if (cat.id === 'science-mathematics') {
        description = 'General science and mathematics questions across all disciplines';
      }
      
      const category = {
        id: cat.id,
        name: displayName,
        description: description,
        topicPath: cat.topicPath,
        questionCount: cat._count.questions,
        children: []
      };
      categoryMap.set(cat.id, category);
      
      // If no parent, it's a root category
      if (!cat.parentId) {
        rootCategories.push(category);
      }
    });

    // Second pass: build parent-child relationships
    categories.forEach(cat => {
      if (cat.parentId) {
        const parent = categoryMap.get(cat.parentId);
        const child = categoryMap.get(cat.id);
        if (parent && child) {
          parent.children.push(child);
        }
      }
    });

    // Keep original question counts - don't aggregate from children
    // This shows the actual number of questions directly in each category
    const calculateTotalQuestionCount = (category: any): number => {
      // Keep the direct question count for this category
      const directQuestions = category.questionCount;
      
      if (category.children && category.children.length > 0) {
        // Recursively process children but don't aggregate upwards
        for (const child of category.children) {
          calculateTotalQuestionCount(child);
        }
      }
      
      return directQuestions;
    };

    // Sort children by question count (descending) then by name
    const sortChildren = (categories: any[]) => {
      categories.forEach(cat => {
        if (cat.children && cat.children.length > 0) {
          cat.children.sort((a: any, b: any) => {
            // First sort by question count (descending)
            if (b.questionCount !== a.questionCount) {
              return b.questionCount - a.questionCount;
            }
            // Then by name for equal counts
            return a.name.localeCompare(b.name);
          });
          sortChildren(cat.children);
        }
      });
    };

    sortChildren(rootCategories);
    
    // Calculate total question counts after sorting
    rootCategories.forEach(category => {
      calculateTotalQuestionCount(category);
    });
    
    rootCategories.sort((a, b) => a.name.localeCompare(b.name));

    return NextResponse.json(rootCategories);
  } catch (error) {
    console.error('Error fetching categories:', error);
    return NextResponse.json(
      { error: 'Failed to fetch categories' },
      { status: 500 }
    );
  }
}