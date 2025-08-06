/**
 * Centralized configuration management
 * Handles environment-specific settings and validation
 */

const isDevelopment = process.env.NODE_ENV === 'development'
const isProduction = process.env.NODE_ENV === 'production'

// Validate required environment variables
const requiredEnvVars = [
  'DATABASE_URL',
  'AUTH0_SECRET',
  'AUTH0_BASE_URL',
  'AUTH0_ISSUER_BASE_URL',
  'AUTH0_CLIENT_ID',
  'AUTH0_CLIENT_SECRET',
]

// Only validate on server-side
if (typeof window === 'undefined') {
  for (const envVar of requiredEnvVars) {
    if (!process.env[envVar]) {
      console.warn(`⚠️  Missing required environment variable: ${envVar}`)
    }
  }
}

export const config = {
  // Environment
  env: process.env.NODE_ENV || 'development',
  isDevelopment,
  isProduction,
  
  // Application URLs
  app: {
    url: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
    apiUrl: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api',
  },
  
  // Auth0 Configuration
  auth0: {
    secret: process.env.AUTH0_SECRET!,
    baseUrl: process.env.AUTH0_BASE_URL!,
    issuerBaseUrl: process.env.AUTH0_ISSUER_BASE_URL!,
    clientId: process.env.AUTH0_CLIENT_ID!,
    clientSecret: process.env.AUTH0_CLIENT_SECRET!,
    
    // Auth0 URLs (computed from base URL)
    urls: {
      callback: `${process.env.AUTH0_BASE_URL}/api/auth/callback`,
      login: `${process.env.AUTH0_BASE_URL}/api/auth/login`,
      logout: process.env.AUTH0_BASE_URL,
    },
    
    // Session configuration
    session: {
      rolling: true,
      rollingDuration: 60 * 60 * 24, // 24 hours
      absoluteDuration: 60 * 60 * 24 * 7, // 7 days
      cookie: {
        httpOnly: true,
        sameSite: isProduction ? 'lax' : 'lax',
        secure: isProduction, // Use secure cookies in production
      },
    },
  },
  
  // Database
  database: {
    url: process.env.DATABASE_URL!,
    // Add connection pool settings for production
    pool: isProduction ? {
      min: 2,
      max: 10,
      idleTimeoutMillis: 30000,
    } : undefined,
  },
  
  // External Services
  services: {
    openai: {
      apiKey: process.env.OPENAI_API_KEY,
      enabled: !!process.env.OPENAI_API_KEY,
    },
    sentry: {
      dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
      enabled: !!process.env.NEXT_PUBLIC_SENTRY_DSN,
      environment: process.env.NODE_ENV || 'development',
    },
    adaptiveService: {
      url: process.env.NEXT_PUBLIC_ADAPTIVE_SERVICE_URL || 'http://localhost:8001',
      enabled: true,
    },
  },
  
  // Feature Flags
  features: {
    adaptiveLearning: process.env.ENABLE_ADAPTIVE_LEARNING !== 'false',
    aiChat: process.env.ENABLE_AI_CHAT !== 'false',
    teams: process.env.ENABLE_TEAMS !== 'false',
    maintenanceMode: process.env.MAINTENANCE_MODE === 'true',
  },
  
  // Security
  security: {
    corsOrigins: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
    cspReportUri: process.env.CSP_REPORT_URI,
    rateLimiting: {
      enabled: isProduction,
      redis: process.env.REDIS_URL,
    },
  },
  
  // Performance
  performance: {
    cacheEnabled: process.env.ENABLE_CACHE === 'true' || isProduction,
    cacheTTL: parseInt(process.env.CACHE_TTL || '3600', 10),
  },
  
  // Email
  email: {
    service: process.env.EMAIL_SERVICE || 'console', // 'console' for dev, 'sendgrid' for prod
    apiKey: process.env.EMAIL_API_KEY,
    from: process.env.EMAIL_FROM || 'noreply@sciencebowl.app',
  },
}

// Helper function to get absolute URL
export function getAbsoluteUrl(path: string = '') {
  const baseUrl = config.app.url
  const cleanPath = path.startsWith('/') ? path : `/${path}`
  return `${baseUrl}${cleanPath}`
}

// Helper function to check if we're in a browser
export const isBrowser = typeof window !== 'undefined'

// Helper function to get API URL
export function getApiUrl(endpoint: string = '') {
  const baseUrl = config.app.apiUrl
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`
  return `${baseUrl}${cleanEndpoint}`
}

export default config