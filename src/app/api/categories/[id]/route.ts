import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const category = await prisma.category.findUnique({
      where: { id },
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
        },
        children: {
          select: {
            id: true,
            name: true,
            description: true,
            topicPath: true,
            _count: {
              select: {
                questions: true
              }
            }
          },
          orderBy: { name: 'asc' }
        }
      }
    });

    if (!category) {
      return NextResponse.json(
        { error: 'Category not found' },
        { status: 404 }
      );
    }

    // Calculate total question count including children
    const calculateTotalQuestionCount = (cat: any): number => {
      let total = cat._count.questions;
      if (cat.children && cat.children.length > 0) {
        for (const child of cat.children) {
          total += calculateTotalQuestionCount(child);
        }
      }
      return total;
    };

    // Transform the data to match the expected format
    const transformedCategory = {
      id: category.id,
      name: category.name,
      description: category.description,
      topicPath: category.topicPath,
      questionCount: calculateTotalQuestionCount(category),
      children: category.children.map(child => ({
        id: child.id,
        name: child.name,
        description: child.description,
        topicPath: child.topicPath,
        questionCount: child._count.questions,
        children: [] // For simplicity, only load one level of children
      }))
    };

    return NextResponse.json(transformedCategory);
  } catch (error) {
    console.error('Error fetching category:', error);
    return NextResponse.json(
      { error: 'Failed to fetch category' },
      { status: 500 }
    );
  }
}