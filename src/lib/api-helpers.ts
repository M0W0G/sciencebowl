import { NextResponse } from 'next/server'
import { ZodError } from 'zod'

export interface ApiError {
  error: string
  message: string
  details?: any
}

export interface ApiSuccess<T = any> {
  success: true
  data?: T
  message?: string
}

export type ApiResponse<T = any> = ApiSuccess<T> | ApiError

/**
 * Standardized error response helper
 */
export function createErrorResponse(
  error: string,
  message: string,
  status: number = 500,
  details?: any
): NextResponse<ApiError> {
  return NextResponse.json(
    {
      error,
      message,
      ...(details && { details })
    },
    { status }
  )
}

/**
 * Standardized success response helper
 */
export function createSuccessResponse<T>(
  data?: T,
  message?: string,
  status: number = 200
): NextResponse<ApiSuccess<T>> {
  return NextResponse.json(
    {
      success: true,
      ...(data !== undefined && { data }),
      ...(message && { message })
    },
    { status }
  )
}

/**
 * Handle common API errors with standardized responses
 */
export function handleApiError(error: unknown): NextResponse<ApiError> {
  // Validation errors
  if (error instanceof ZodError) {
    return createErrorResponse(
      'Validation failed',
      'Invalid request data',
      400,
      error.issues
    )
  }

  // Database constraint errors
  if (error instanceof Error) {
    if (error.message.includes('Unique constraint')) {
      return createErrorResponse(
        'Conflict',
        'Resource already exists',
        409
      )
    }
    
    if (error.message.includes('Foreign key constraint')) {
      return createErrorResponse(
        'Bad request',
        'Referenced resource not found',
        400
      )
    }

    // Custom application errors
    if (error.message.includes('Unauthorized')) {
      return createErrorResponse(
        'Unauthorized',
        'Please log in to access this resource',
        401
      )
    }

    if (error.message.includes('Forbidden')) {
      return createErrorResponse(
        'Forbidden',
        'You do not have permission to access this resource',
        403
      )
    }

    if (error.message.includes('Not found')) {
      return createErrorResponse(
        'Not found',
        'The requested resource was not found',
        404
      )
    }
  }

  // Log unexpected errors for debugging
  console.error('Unexpected API error:', error)

  // Generic server error
  return createErrorResponse(
    'Internal server error',
    'An unexpected error occurred',
    500
  )
}

/**
 * Async error wrapper for API routes
 */
export function withErrorHandling<T extends any[], R>(
  handler: (...args: T) => Promise<R>
) {
  return async (...args: T): Promise<R | NextResponse<ApiError>> => {
    try {
      return await handler(...args)
    } catch (error) {
      return handleApiError(error)
    }
  }
}

/**
 * Validate required environment variables
 */
export function validateEnvVar(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`)
  }
  return value
}

/**
 * Parse and validate pagination parameters
 */
export function parsePaginationParams(searchParams: URLSearchParams) {
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10))
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '10', 10)))
  const offset = (page - 1) * limit

  return { page, limit, offset }
}