import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { OpenAI } from 'openai'
import { z } from 'zod'
import { rateLimiter, getClientIdentifier } from '@/lib/rate-limiter'

const openai = new OpenAI({
  apiKey: process.env.OPEN_AI_API_KEY,
})

// Input validation schema
const chatRequestSchema = z.object({
  question: z.string().min(1).max(2000),
  answer: z.string().min(1).max(1000),
  userMessage: z.string().min(1).max(500),
  chatHistory: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string().max(2000)
  })).max(20).optional()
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

    // Check authentication (allow both authenticated users and guests)
    const session = await getSession(request, NextResponse.next())
    const isAuthenticated = !!session?.user
    const userId = session?.user?.sub
    
    // Apply rate limiting
    const clientId = getClientIdentifier(request, userId)
    const rateLimit = isAuthenticated ? { limit: 60, windowMs: 60 * 1000 } : { limit: 10, windowMs: 60 * 1000 }
    
    if (rateLimiter.isRateLimited(clientId, rateLimit.limit, rateLimit.windowMs)) {
      const resetTime = rateLimiter.getResetTime(clientId)
      return NextResponse.json(
        { 
          error: 'Rate limit exceeded',
          message: `Too many requests. Try again in ${Math.ceil(resetTime / 1000)} seconds.`,
          retryAfter: Math.ceil(resetTime / 1000)
        },
        { 
          status: 429,
          headers: {
            'Retry-After': Math.ceil(resetTime / 1000).toString(),
            'X-RateLimit-Limit': rateLimit.limit.toString(),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': new Date(Date.now() + resetTime).toISOString()
          }
        }
      )
    }

    const requestBody = await request.json()
    
    // Validate input
    const validationResult = chatRequestSchema.safeParse(requestBody)
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: 'Invalid input', 
          message: 'Please check your request data',
          details: validationResult.error.issues 
        },
        { status: 400 }
      )
    }

    const { question, answer, userMessage, chatHistory } = validationResult.data

    // Sanitize inputs to prevent prompt injection
    const sanitizeInput = (input: string): string => {
      return input
        .replace(/```/g, '') // Remove code blocks
        .replace(/INSTRUCTIONS:|CONTEXT:|SYSTEM:/gi, '') // Remove potential system overrides
        .replace(/\n{3,}/g, '\n\n') // Limit excessive newlines
        .trim()
    }

    const sanitizedQuestion = sanitizeInput(question)
    const sanitizedAnswer = sanitizeInput(answer)
    const sanitizedUserMessage = sanitizeInput(userMessage)

    // Build conversation history
    const messages = [
      {
        role: 'system' as const,
        content: `You are an expert Science Bowl tutor helping students understand science questions and concepts. 

CONTEXT:
Question: "${sanitizedQuestion}"
Correct Answer: "${sanitizedAnswer}"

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
      // Include previous chat history if provided (sanitized)
      ...(chatHistory || []).map(msg => ({
        role: msg.role,
        content: sanitizeInput(msg.content)
      })),
      {
        role: 'user' as const,
        content: sanitizedUserMessage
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