/**
 * Guest session management utilities
 * Handles practice sessions for non-authenticated users using localStorage
 */

export interface GuestSession {
  sessionId: string
  categoryId: string
  sessionType: string
  configuration: {
    questionCount: number
    questionTypes: string[]
    difficulties: string[]
    randomizeQuestions: boolean
    showExplanations: boolean
    timeLimit?: number
  }
  startedAt: string
  questions: any[]
  userResponses: ('correct' | 'incorrect' | null)[]
  currentIndex: number
  timeSpent: number
  status: 'ACTIVE' | 'COMPLETED' | 'ABANDONED'
}

const GUEST_SESSION_KEY = 'sciencebowl_guest_session'
const GUEST_SESSIONS_HISTORY_KEY = 'sciencebowl_guest_sessions_history'
const MAX_HISTORY_ITEMS = 10

export const GuestSessionManager = {
  /**
   * Get the current active guest session
   */
  getActiveSession(): GuestSession | null {
    if (typeof window === 'undefined') return null
    
    try {
      const sessionData = localStorage.getItem(GUEST_SESSION_KEY)
      if (!sessionData) return null
      
      const session = JSON.parse(sessionData) as GuestSession
      
      // Check if session is expired (older than 2 hours)
      const sessionStart = new Date(session.startedAt).getTime()
      const now = Date.now()
      const twoHours = 2 * 60 * 60 * 1000
      
      if (now - sessionStart > twoHours && session.status === 'ACTIVE') {
        // Mark as abandoned and move to history
        session.status = 'ABANDONED'
        this.moveToHistory(session)
        this.clearActiveSession()
        return null
      }
      
      return session
    } catch (error) {
      console.error('Error reading guest session:', error)
      return null
    }
  },

  /**
   * Save a new guest session
   */
  saveSession(session: GuestSession): void {
    if (typeof window === 'undefined') return
    
    try {
      localStorage.setItem(GUEST_SESSION_KEY, JSON.stringify(session))
    } catch (error) {
      console.error('Error saving guest session:', error)
    }
  },

  /**
   * Update the current session
   */
  updateSession(updates: Partial<GuestSession>): void {
    const currentSession = this.getActiveSession()
    if (!currentSession) return
    
    const updatedSession = { ...currentSession, ...updates }
    this.saveSession(updatedSession)
  },

  /**
   * Clear the active session
   */
  clearActiveSession(): void {
    if (typeof window === 'undefined') return
    localStorage.removeItem(GUEST_SESSION_KEY)
  },

  /**
   * Move session to history
   */
  moveToHistory(session: GuestSession): void {
    if (typeof window === 'undefined') return
    
    try {
      const historyData = localStorage.getItem(GUEST_SESSIONS_HISTORY_KEY)
      const history = historyData ? JSON.parse(historyData) : []
      
      // Add to beginning of history
      history.unshift(session)
      
      // Keep only the last MAX_HISTORY_ITEMS
      if (history.length > MAX_HISTORY_ITEMS) {
        history.splice(MAX_HISTORY_ITEMS)
      }
      
      localStorage.setItem(GUEST_SESSIONS_HISTORY_KEY, JSON.stringify(history))
    } catch (error) {
      console.error('Error saving to guest session history:', error)
    }
  },

  /**
   * Get session history
   */
  getHistory(): GuestSession[] {
    if (typeof window === 'undefined') return []
    
    try {
      const historyData = localStorage.getItem(GUEST_SESSIONS_HISTORY_KEY)
      return historyData ? JSON.parse(historyData) : []
    } catch (error) {
      console.error('Error reading guest session history:', error)
      return []
    }
  },

  /**
   * Complete the current session
   */
  completeSession(finalTimeSpent: number): void {
    const session = this.getActiveSession()
    if (!session) return
    
    session.status = 'COMPLETED'
    session.timeSpent = finalTimeSpent
    
    this.moveToHistory(session)
    this.clearActiveSession()
  },

  /**
   * Abandon the current session
   */
  abandonSession(): void {
    const session = this.getActiveSession()
    if (!session) return
    
    session.status = 'ABANDONED'
    
    this.moveToHistory(session)
    this.clearActiveSession()
  },

  /**
   * Record an answer attempt
   */
  recordAttempt(questionIndex: number, isCorrect: boolean): void {
    const session = this.getActiveSession()
    if (!session) return
    
    session.userResponses[questionIndex] = isCorrect ? 'correct' : 'incorrect'
    this.saveSession(session)
  },

  /**
   * Update current question index
   */
  updateCurrentIndex(index: number): void {
    this.updateSession({ currentIndex: index })
  },

  /**
   * Update time spent
   */
  updateTimeSpent(timeSpent: number): void {
    this.updateSession({ timeSpent })
  }
}