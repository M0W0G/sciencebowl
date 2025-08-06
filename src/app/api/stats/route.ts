import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    // Get total science questions count only
    const totalQuestions = await prisma.question.count({
      where: {
        category: {
          OR: [
            { id: 'science-mathematics' },
            { parentId: 'science-mathematics' },
            { id: { startsWith: 'science-mathematics.' } },
            { parentId: { startsWith: 'science-mathematics.' } }
          ]
        }
      }
    });
    
    // Get total science categories count (only science root and direct children)
    const totalCategories = await prisma.category.count({
      where: {
        OR: [
          { id: 'science-mathematics' },
          { parentId: 'science-mathematics' },
          { id: { startsWith: 'science-mathematics.' } },
          { parentId: { startsWith: 'science-mathematics.' } }
        ]
      }
    });
    
    // Get question type distribution (science questions only)
    const questionTypeStats = await prisma.question.groupBy({
      by: ['questionType'],
      _count: true,
      where: {
        category: {
          OR: [
            { id: 'science-mathematics' },
            { parentId: 'science-mathematics' },
            { id: { startsWith: 'science-mathematics.' } },
            { parentId: { startsWith: 'science-mathematics.' } }
          ]
        }
      }
    });
    
    // Get difficulty distribution (science questions only)
    const difficultyStats = await prisma.question.groupBy({
      by: ['difficulty'],
      _count: true,
      where: {
        category: {
          OR: [
            { id: 'science-mathematics' },
            { parentId: 'science-mathematics' },
            { id: { startsWith: 'science-mathematics.' } },
            { parentId: { startsWith: 'science-mathematics.' } }
          ]
        }
      }
    });
    
    return NextResponse.json({
      totalQuestions,
      totalCategories,
      questionTypes: questionTypeStats.reduce((acc, stat) => {
        acc[stat.questionType] = stat._count;
        return acc;
      }, {} as Record<string, number>),
      difficulties: difficultyStats.reduce((acc, stat) => {
        acc[stat.difficulty] = stat._count;
        return acc;
      }, {} as Record<string, number>)
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    return NextResponse.json(
      { error: 'Failed to fetch statistics' },
      { status: 500 }
    );
  }
}