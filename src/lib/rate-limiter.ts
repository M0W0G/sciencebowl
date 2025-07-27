/**
 * Simple in-memory rate limiter for API endpoints
 * For production, consider using Redis or a dedicated rate limiting service
 */

interface RateLimitEntry {
  count: number
  resetTime: number
}

class RateLimiter {
  private requests = new Map<string, RateLimitEntry>()
  private cleanupInterval: NodeJS.Timeout

  constructor() {
    // Clean up expired entries every 5 minutes
    this.cleanupInterval = setInterval(() => {
      const now = Date.now()
      for (const [key, entry] of this.requests.entries()) {
        if (now > entry.resetTime) {
          this.requests.delete(key)
        }
      }
    }, 5 * 60 * 1000)
  }

  /**
   * Check if a request should be rate limited
   * @param identifier - Unique identifier for the client (IP, user ID, etc.)
   * @param limit - Maximum requests allowed
   * @param windowMs - Time window in milliseconds
   * @returns true if rate limit exceeded
   */
  isRateLimited(identifier: string, limit: number, windowMs: number): boolean {
    const now = Date.now()
    const entry = this.requests.get(identifier)

    if (!entry || now > entry.resetTime) {
      // First request or window expired
      this.requests.set(identifier, {
        count: 1,
        resetTime: now + windowMs
      })
      return false
    }

    if (entry.count >= limit) {
      return true
    }

    // Increment counter
    entry.count++
    this.requests.set(identifier, entry)
    return false
  }

  /**
   * Get the time until rate limit resets for an identifier
   */
  getResetTime(identifier: string): number {
    const entry = this.requests.get(identifier)
    return entry ? Math.max(0, entry.resetTime - Date.now()) : 0
  }

  /**
   * Get current request count for an identifier
   */
  getCurrentCount(identifier: string): number {
    const now = Date.now()
    const entry = this.requests.get(identifier)
    return entry && now <= entry.resetTime ? entry.count : 0
  }

  /**
   * Clear rate limit for an identifier
   */
  clearLimit(identifier: string): void {
    this.requests.delete(identifier)
  }

  /**
   * Cleanup method for graceful shutdown
   */
  cleanup(): void {
    clearInterval(this.cleanupInterval)
    this.requests.clear()
  }
}

// Export singleton instance
export const rateLimiter = new RateLimiter()

/**
 * Get client identifier for rate limiting
 * Uses user ID if authenticated, otherwise falls back to IP
 */
export function getClientIdentifier(request: Request, userId?: string): string {
  if (userId) {
    return `user:${userId}`
  }

  // Try to get IP from various headers
  const forwarded = request.headers.get('x-forwarded-for')
  const realIp = request.headers.get('x-real-ip')
  const remoteAddr = request.headers.get('x-vercel-forwarded-for')
  
  const ip = forwarded?.split(',')[0] || realIp || remoteAddr || 'unknown'
  return `ip:${ip}`
}