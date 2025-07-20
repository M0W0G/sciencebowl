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
  includeSubcategories?: boolean;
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

    // Validate arrays are not empty
    if (config.questionTypes.length === 0 || config.difficulties.length === 0) {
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
    const descendantIds = await getAllDescendantIds(config.categoryId);
    
    // Always include subcategories if they exist OR if explicitly requested
    let categoryIds: string[] = [config.categoryId];
    if (config.includeSubcategories || descendantIds.length > 0) {
      categoryIds = [config.categoryId, ...descendantIds];
    }

    // Build query filters
    const whereClause: any = {
      categoryId: {
        in: categoryIds
      },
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