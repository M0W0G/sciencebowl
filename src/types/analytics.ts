// Analytics types for the Science Bowl application
// These types provide comprehensive type safety for the analytics system

export interface SessionConfiguration {
  questionCount: number
  questionTypes: string[]
  difficulties: string[]
  randomizeQuestions: boolean
  showExplanations: boolean
  timeLimit?: number // in seconds
  [key: string]: any // Allow additional properties for JSON compatibility
}

export interface PracticeSessionData {
  id: string
  userId: string
  categoryId: string
  sessionType: 'FLASHCARD' | 'TIMED' | 'ADAPTIVE'
  status: 'ACTIVE' | 'COMPLETED' | 'ABANDONED'
  startedAt: Date
  completedAt?: Date
  questionsCount: number
  correctAnswers: number
  timeSpent: number // in seconds
  configuration: SessionConfiguration
  createdAt: Date
  updatedAt: Date
}

export interface AnswerAttemptData {
  id: string
  userId: string
  questionId: string
  sessionId?: string
  submittedAnswer: string
  isCorrect: boolean
  responseTime?: number // in milliseconds
  attemptedAt: Date
}

export interface UserAnalyticsData {
  id: string
  userId: string
  totalQuestions: number
  totalCorrect: number
  totalTimeSpent: number // in seconds
  totalSessions: number
  currentStreak: number
  longestStreak: number
  lastPracticeDate?: Date
  averageResponseTime?: number // in milliseconds
  averageAccuracy?: number // percentage
  averageSessionLength?: number // in minutes
  createdAt: Date
  updatedAt: Date
}

export interface CategoryAnalyticsData {
  id: string
  userId: string
  categoryId: string
  questionsAnswered: number
  correctAnswers: number
  timeSpent: number // in seconds
  averageResponseTime?: number // in milliseconds
  accuracy?: number // percentage
  lastPracticed?: Date
  createdAt: Date
  updatedAt: Date
}

// API Request/Response types
export interface StartSessionRequest {
  categoryId: string
  sessionType: 'FLASHCARD' | 'TIMED' | 'ADAPTIVE'
  configuration: SessionConfiguration
}

export interface StartSessionResponse {
  sessionId: string
  message: string
}

export interface RecordAttemptRequest {
  sessionId: string
  questionId: string
  submittedAnswer: string
  isCorrect: boolean
  responseTime?: number // in milliseconds
}

export interface RecordAttemptResponse {
  success: boolean
  message: string
}

export interface CompleteSessionRequest {
  sessionId: string
  finalTimeSpent: number // in seconds
}

export interface CompleteSessionResponse {
  success: boolean
  sessionSummary: {
    questionsCount: number
    correctAnswers: number
    accuracy: number
    timeSpent: number
    averageResponseTime?: number
  }
  message: string
}

export interface UserStatsResponse {
  userAnalytics: UserAnalyticsData
  categoryAnalytics: CategoryAnalyticsData[]
  recentSessions: PracticeSessionData[]
  streakData: {
    currentStreak: number
    longestStreak: number
    streakDays: string[] // ISO date strings
  }
}

// Dashboard analytics types
export interface HeatmapData {
  date: string
  questions: number
  sessions: number
}

export interface TimeSpentData {
  date: string
  timeSpent: number
  questionsAnswered: number
  efficiency: number
}

export interface CategoryPerformanceData {
  category: string
  accuracy: number
  questionsAnswered: number
  timeSpent: number
  avgTimePerQuestion: number
  improvement: number
}

export interface StrengthWeaknessData {
  category: string
  accuracy: number
  questionsAnswered: number
  improvement: number
}

export interface AnalyticsOverview {
  totalQuestions: number
  totalTime: number
  averageAccuracy: number
  currentStreak: number
  longestStreak: number
  totalSessions: number
  weeklyGrowth: number
}

export interface RecentActivityData {
  id: string
  date: string
  questionsAnswered: number
  accuracy: number
  timeSpent: number
  sessionType: 'FLASHCARD' | 'TIMED' | 'ADAPTIVE'
  topCategory: string
}

// Error types
export interface AnalyticsError {
  code: string
  message: string
  details?: Record<string, any>
}

// Validation types
export interface SessionValidationResult {
  isValid: boolean
  errors: string[]
}

// Analytics calculation types
export interface StreakCalculation {
  currentStreak: number
  longestStreak: number
  streakDays: Date[]
}

export interface AccuracyTrend {
  period: string
  accuracy: number
  questionsAnswered: number
}

export interface CategoryImprovement {
  categoryId: string
  categoryName: string
  previousAccuracy: number
  currentAccuracy: number
  improvement: number
  questionsAnswered: number
}

// Export utility types
export type SessionStatus = 'ACTIVE' | 'COMPLETED' | 'ABANDONED'
export type SessionType = 'FLASHCARD' | 'TIMED' | 'ADAPTIVE'
export type TimeRange = '7d' | '30d' | '90d' | '1y'