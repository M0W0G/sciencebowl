import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

interface AvailableCountRequest {
  categoryId: string;
  questionTypes: string[];
  difficulties: string[];
  includeSubcategories?: boolean;
}

export async function POST(request: Request) {
  try {
    const { categoryId, questionTypes, difficulties, includeSubcategories }: AvailableCountRequest = await request.json();
    
    // Validate required fields
    if (!categoryId || !questionTypes || !difficulties) {
      return NextResponse.json(
        { error: 'Missing required fields: categoryId, questionTypes, difficulties' },
        { status: 400 }
      );
    }

    // Validate arrays are not empty
    if (questionTypes.length === 0 || difficulties.length === 0) {
      return NextResponse.json(
        { error: 'Question types and difficulties cannot be empty' },
        { status: 400 }
      );
    }

    // Recursive function to get all descendant categories
    const getAllDescendantIds = async (parentId: string): Promise<string[]> => {
      const children = await prisma.category.findMany({
        where: { parentId },
        select: { id: true }
      });
      
      const childIds = children.map(child => child.id);
      const descendantIds = await Promise.all(
        childIds.map(childId => getAllDescendantIds(childId))
      );
      
      return [...childIds, ...descendantIds.flat()];
    };

    // Get all descendant category IDs
    const descendantIds = await getAllDescendantIds(categoryId);
    
    // Always include subcategories if they exist OR if explicitly requested
    let categoryIds: string[] = [categoryId];
    if (includeSubcategories || descendantIds.length > 0) {
      categoryIds = [categoryId, ...descendantIds];
    }

    // Build query filters
    const whereClause = {
      categoryId: {
        in: categoryIds
      },
      questionType: {
        in: questionTypes as any[]
      },
      difficulty: {
        in: difficulties as any[]
      }
    };

    // Get count of matching questions
    const availableCount = await prisma.question.count({
      where: whereClause
    });

    // Also get breakdown by question type and difficulty for detailed info
    const [typeBreakdown, difficultyBreakdown] = await Promise.all([
      prisma.question.groupBy({
        by: ['questionType'],
        where: whereClause,
        _count: true
      }),
      prisma.question.groupBy({
        by: ['difficulty'],
        where: whereClause,
        _count: true
      })
    ]);

    const response = {
      availableCount,
      breakdown: {
        byType: typeBreakdown.reduce((acc, item) => {
          acc[item.questionType] = item._count;
          return acc;
        }, {} as Record<string, number>),
        byDifficulty: difficultyBreakdown.reduce((acc, item) => {
          acc[item.difficulty] = item._count;
          return acc;
        }, {} as Record<string, number>)
      }
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error getting available question count:', error);
    return NextResponse.json(
      { error: 'Failed to get available question count' },
      { status: 500 }
    );
  }
}