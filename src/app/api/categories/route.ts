import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    // Get all categories with their hierarchy
    const categories = await prisma.category.findMany({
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

    // Build the hierarchy from flat data
    const categoryMap = new Map();
    const rootCategories: any[] = [];

    // First pass: create all category objects
    categories.forEach(cat => {
      const category = {
        id: cat.id,
        name: cat.name,
        description: cat.description,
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

    // Calculate total question count for each category (including descendants)
    const calculateTotalQuestionCount = (category: any): number => {
      let total = category.questionCount; // Direct questions in this category
      
      if (category.children && category.children.length > 0) {
        // Add questions from all children
        for (const child of category.children) {
          total += calculateTotalQuestionCount(child);
        }
        // Update the category's question count to include children
        category.questionCount = total;
      }
      
      return total;
    };

    // Sort children by name
    const sortChildren = (categories: any[]) => {
      categories.forEach(cat => {
        if (cat.children && cat.children.length > 0) {
          cat.children.sort((a: any, b: any) => a.name.localeCompare(b.name));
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