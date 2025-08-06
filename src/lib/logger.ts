/**
 * Centralized logging utility for production-ready logging
 * Replaces console.log statements with structured logging
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error'

interface LogContext {
  userId?: string
  sessionId?: string
  questionId?: string
  teamId?: string
  [key: string]: any
}

class Logger {
  private isDevelopment = process.env.NODE_ENV === 'development'
  private isTest = process.env.NODE_ENV === 'test'

  private log(level: LogLevel, message: string, context?: LogContext) {
    // In test environment, suppress logs unless explicitly enabled
    if (this.isTest && !process.env.ENABLE_TEST_LOGS) {
      return
    }

    // In production, only log warnings and errors
    if (!this.isDevelopment && level === 'debug') {
      return
    }

    const timestamp = new Date().toISOString()
    const logEntry = {
      timestamp,
      level,
      message,
      ...context
    }

    // In development, use console methods for better DX
    if (this.isDevelopment) {
      switch (level) {
        case 'debug':
          console.debug(`[DEBUG] ${message}`, context || '')
          break
        case 'info':
          console.info(`[INFO] ${message}`, context || '')
          break
        case 'warn':
          console.warn(`[WARN] ${message}`, context || '')
          break
        case 'error':
          console.error(`[ERROR] ${message}`, context || '')
          break
      }
    } else {
      // In production, output structured JSON logs
      // These can be picked up by log aggregation services
      console.log(JSON.stringify(logEntry))
    }
  }

  debug(message: string, context?: LogContext) {
    this.log('debug', message, context)
  }

  info(message: string, context?: LogContext) {
    this.log('info', message, context)
  }

  warn(message: string, context?: LogContext) {
    this.log('warn', message, context)
  }

  error(message: string, error?: Error | unknown, context?: LogContext) {
    const errorContext = {
      ...context,
      error: error instanceof Error ? {
        message: error.message,
        stack: error.stack,
        name: error.name
      } : error
    }
    this.log('error', message, errorContext)
  }

  // Special method for performance monitoring
  performance(operation: string, duration: number, context?: LogContext) {
    this.log('info', `Performance: ${operation}`, {
      ...context,
      operation,
      durationMs: duration,
      performanceMetric: true
    })
  }

  // Special method for IRT calibration logging
  calibration(message: string, context: LogContext) {
    this.log('info', `IRT Calibration: ${message}`, {
      ...context,
      calibrationEvent: true
    })
  }
}

export const logger = new Logger()