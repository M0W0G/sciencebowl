import { NextRequest, NextResponse } from 'next/server'
import { OpenAI } from 'openai'

const openai = new OpenAI({
  apiKey: process.env.OPEN_AI_API_KEY,
})

export async function POST(request: NextRequest) {
  try {
    // Check if API key is configured
    if (!process.env.OPEN_AI_API_KEY) {
      return NextResponse.json(
        { error: 'AI chat feature is not configured' },
        { status: 503 }
      )
    }

    const { question, answer, userMessage, chatHistory } = await request.json()

    if (!question || !answer || !userMessage) {
      return NextResponse.json(
        { error: 'Missing required fields: question, answer, userMessage' },
        { status: 400 }
      )
    }

    // Build conversation history
    const messages = [
      {
        role: 'system' as const,
        content: `You are an expert Science Bowl tutor helping students understand science questions and concepts. 

CONTEXT:
Question: "${question}"
Correct Answer: "${answer}"

INSTRUCTIONS:
- The student has already answered this question and seen the correct answer
- Provide educational explanations that help them understand the concept
- Be encouraging and supportive in your tone
- Focus on the underlying scientific principles
- If they ask for clarification, provide clear explanations
- If they ask related questions, connect them back to the core concept
- Keep responses concise but thorough (2-3 paragraphs max)
- Use appropriate scientific terminology but explain complex terms
- If the question involves calculations, show the steps clearly

The student can ask you anything about this question, the concept it tests, or related topics.`
      },
      // Include previous chat history if provided
      ...(chatHistory || []),
      {
        role: 'user' as const,
        content: userMessage
      }
    ]

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages,
      max_tokens: 500,
      temperature: 0.7,
    })

    const aiResponse = completion.choices[0]?.message?.content

    if (!aiResponse) {
      return NextResponse.json(
        { error: 'No response generated' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      response: aiResponse,
      usage: completion.usage
    })

  } catch (error) {
    console.error('Chat API error:', error)
    
    if (error instanceof Error && error.message.includes('API key')) {
      return NextResponse.json(
        { error: 'OpenAI API configuration error' },
        { status: 500 }
      )
    }

    return NextResponse.json(
      { error: 'Failed to generate AI response' },
      { status: 500 }
    )
  }
}