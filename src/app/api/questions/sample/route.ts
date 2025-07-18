import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    // Get sample questions of different types
    const tossupQuestions = await prisma.question.findMany({
      where: { questionType: 'TOSSUP' },
      include: {
        category: {
          select: {
            name: true,
            topicPath: true
          }
        }
      },
      take: 5,
      orderBy: { createdAt: 'desc' }
    });

    const bonusQuestions = await prisma.question.findMany({
      where: { questionType: 'BONUS' },
      include: {
        category: {
          select: {
            name: true,
            topicPath: true
          }
        }
      },
      take: 3,
      orderBy: { createdAt: 'desc' }
    });

    // Combine and return both types
    const allQuestions = [...tossupQuestions, ...bonusQuestions];
    
    return NextResponse.json(allQuestions);
  } catch (error) {
    console.error('Error fetching sample questions:', error);
    return NextResponse.json(
      { error: 'Failed to fetch questions' },
      { status: 500 }
    );
  }
}