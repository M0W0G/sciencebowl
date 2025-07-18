import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

interface PracticeConfig {
  categoryId: string;
  questionCount: number;
  questionTypes: string[];
  difficulties: string[];
  practiceMode: 'flashcard' | 'timed' | 'adaptive';
  randomOrder: boolean;
  showExplanations: boolean;
  timeLimit?: number;
}

export async function POST(request: Request) {
  try {
    const config: PracticeConfig = await request.json();
    
    // Validate configuration
    if (!config.categoryId || config.questionCount <= 0) {
      return NextResponse.json(
        { error: 'Invalid configuration' },
        { status: 400 }
      );
    }

    // Build query filters
    const whereClause: any = {
      categoryId: config.categoryId,
      questionType: {
        in: config.questionTypes
      },
      difficulty: {
        in: config.difficulties
      }
    };

    // Get total count of matching questions
    const totalCount = await prisma.question.count({
      where: whereClause
    });

    if (totalCount === 0) {
      return NextResponse.json(
        { 
          error: 'No questions found matching the criteria',
          details: {
            categoryId: config.categoryId,
            questionTypes: config.questionTypes,
            difficulties: config.difficulties,
            availableCount: 0
          }
        },
        { status: 404 }
      );
    }

    // Validate that requested count doesn't exceed available count
    if (config.questionCount > totalCount) {
      return NextResponse.json(
        { 
          error: `Requested ${config.questionCount} questions but only ${totalCount} available with current filters`,
          details: {
            requested: config.questionCount,
            available: totalCount,
            categoryId: config.categoryId,
            questionTypes: config.questionTypes,
            difficulties: config.difficulties
          }
        },
        { status: 400 }
      );
    }

    // Determine how many questions to fetch
    const questionCount = Math.min(config.questionCount, totalCount);

    // Fetch questions
    const questions = await prisma.question.findMany({
      where: whereClause,
      include: {
        category: {
          select: {
            name: true,
            topicPath: true
          }
        }
      },
      take: config.randomOrder ? undefined : questionCount,
      orderBy: config.randomOrder ? undefined : { createdAt: 'desc' }
    });

    // If randomOrder is true, shuffle the questions and take the desired count
    let finalQuestions = questions;
    if (config.randomOrder) {
      // Fisher-Yates shuffle
      for (let i = questions.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [questions[i], questions[j]] = [questions[j], questions[i]];
      }
      finalQuestions = questions.slice(0, questionCount);
    }

    // Transform data to match frontend expectations
    const transformedQuestions = finalQuestions.map(question => ({
      id: question.id,
      prompt: question.prompt,
      answer: question.answer,
      questionType: question.questionType,
      difficulty: question.difficulty,
      category: question.category,
      sourceSet: question.sourceSet,
      year: question.year,
      metadata: question.metadata
    }));

    return NextResponse.json(transformedQuestions);
  } catch (error) {
    console.error('Error fetching practice questions:', error);
    return NextResponse.json(
      { error: 'Failed to fetch practice questions' },
      { status: 500 }
    );
  }
}