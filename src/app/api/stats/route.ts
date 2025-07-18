import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    // Get total questions count
    const totalQuestions = await prisma.question.count();
    
    // Get total categories count (only root categories)
    const totalCategories = await prisma.category.count({
      where: { parentId: null }
    });
    
    // Get question type distribution
    const questionTypeStats = await prisma.question.groupBy({
      by: ['questionType'],
      _count: true
    });
    
    // Get difficulty distribution
    const difficultyStats = await prisma.question.groupBy({
      by: ['difficulty'],
      _count: true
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