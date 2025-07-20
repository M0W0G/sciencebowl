/**
 * Improved auto-grader for Science Bowl short answer questions
 * Uses keyword matching and intelligent parsing instead of string distance
 */
export class AutoGraderV2 {
  /**
   * Extract key terms from a Science Bowl answer
   * Removes common words and extracts important names, numbers, concepts
   */
  private static extractKeyTerms(text: string): string[] {
    // Common words to ignore in Science Bowl answers
    const stopWords = new Set([
      'a', 'an', 'the', 'and', 'or', 'of', 'in', 'on', 'at', 'to', 'for', 
      'with', 'by', 'from', 'as', 'is', 'was', 'are', 'were', 'been',
      'accept', 'prompt', 'without', 'initial', 'either', 'both', 'any',
      'his', 'her', 'its', 'their', 'this', 'that', 'these', 'those'
    ])
    
    // Normalize and split into words
    const normalized = text
      .toLowerCase()
      .replace(/['']/g, "'") // Normalize quotes
      .replace(/[""]/g, '"')
      .replace(/[-–—]/g, ' ') // Replace dashes with spaces
      .replace(/[^\w\s']/g, ' ') // Remove punctuation except apostrophes
      .replace(/\s+/g, ' ')
      .trim()
    
    // Split and filter
    const words = normalized.split(' ')
      .filter(word => word.length > 1 && !stopWords.has(word))
    
    // Also extract numbers and keep them as important
    const numbers = text.match(/\d+/g) || []
    
    return [...words, ...numbers]
  }
  
  /**
   * Parse Science Bowl answer format to extract acceptable answer variants
   */
  private static parseAnswerVariants(answer: string): string[][] {
    const variants: string[][] = []
    
    // Remove content in square brackets like [or ...] unless it contains important info
    let cleanedAnswer = answer.replace(/\[or[^\]]*\]/gi, '')
    
    // Extract main answer and alternatives separated by semicolons
    const mainParts = cleanedAnswer.split(/[;]/g)
    
    for (const part of mainParts) {
      // Handle "accept" clauses
      if (part.toLowerCase().includes('accept')) {
        const acceptMatch = part.match(/accept\s+(.+?)(?:\s+and\s+prompt|$)/i)
        if (acceptMatch) {
          const acceptedAnswer = acceptMatch[1].trim()
          variants.push(this.extractKeyTerms(acceptedAnswer))
        }
      } else {
        // Extract alternatives with "or"
        const orParts = part.split(/\s+or\s+/i)
        for (const orPart of orParts) {
          const keyTerms = this.extractKeyTerms(orPart)
          if (keyTerms.length > 0) {
            variants.push(keyTerms)
          }
        }
      }
    }
    
    // Also add the full answer's key terms as a variant
    const fullKeyTerms = this.extractKeyTerms(answer)
    if (fullKeyTerms.length > 0) {
      variants.push(fullKeyTerms)
    }
    
    return variants
  }
  
  /**
   * Calculate how well the user's answer matches an acceptable answer variant
   * Returns a score from 0-100
   */
  private static calculateMatch(userTerms: string[], acceptableTerms: string[]): number {
    if (userTerms.length === 0 || acceptableTerms.length === 0) return 0
    
    // Count matching terms
    let matches = 0
    const userSet = new Set(userTerms)
    
    for (const term of acceptableTerms) {
      if (userSet.has(term)) {
        matches++
      }
    }
    
    // Calculate match percentage based on the shorter answer
    const minLength = Math.min(userTerms.length, acceptableTerms.length)
    const matchPercentage = (matches / minLength) * 100
    
    // Bonus for having the most important terms (usually names and numbers)
    const importantTerms = acceptableTerms.filter(term => 
      /^[A-Z]/.test(term) || // Capitalized words (names)
      /\d/.test(term) || // Numbers
      term.length > 6 // Longer technical terms
    )
    
    let importantMatches = 0
    for (const important of importantTerms) {
      if (userSet.has(important.toLowerCase())) {
        importantMatches++
      }
    }
    
    const importantBonus = importantTerms.length > 0 
      ? (importantMatches / importantTerms.length) * 20 
      : 0
    
    return Math.min(100, matchPercentage + importantBonus)
  }
  
  /**
   * Grade a user's answer against the correct answer
   */
  static gradeAnswer(userAnswer: string, correctAnswer: string, threshold: number = 75): {
    isCorrect: boolean
    confidence: number
    similarity: number
    normalizedUser: string
    normalizedCorrect: string
    debugInfo?: string
  } {
    console.log('=== AUTO-GRADER V2 DEBUG ===')
    console.log('User answer:', userAnswer)
    console.log('Correct answer:', correctAnswer)
    
    // Extract key terms from user answer
    const userTerms = this.extractKeyTerms(userAnswer)
    console.log('User key terms:', userTerms)
    
    // Parse acceptable answer variants
    const acceptableVariants = this.parseAnswerVariants(correctAnswer)
    console.log('Acceptable variants:', acceptableVariants)
    
    // Find the best matching variant
    let bestScore = 0
    let bestVariant: string[] = []
    
    for (const variant of acceptableVariants) {
      const score = this.calculateMatch(userTerms, variant)
      console.log(`Score for variant ${variant.join(' ')}: ${score}`)
      
      if (score > bestScore) {
        bestScore = score
        bestVariant = variant
      }
    }
    
    // Special case: if user has all the key terms from a variant, it's likely correct
    const hasAllKeyTerms = bestVariant.length > 0 && 
      bestVariant.every(term => userTerms.includes(term))
    
    if (hasAllKeyTerms) {
      bestScore = Math.max(bestScore, 90)
    }
    
    const isCorrect = bestScore >= threshold
    
    console.log('Best score:', bestScore)
    console.log('Is correct:', isCorrect)
    console.log('=== END DEBUG ===')
    
    return {
      isCorrect,
      confidence: Math.round(bestScore),
      similarity: Math.round(bestScore),
      normalizedUser: userTerms.join(' '),
      normalizedCorrect: bestVariant.join(' '),
      debugInfo: `Matched ${bestVariant.filter(t => userTerms.includes(t)).length}/${bestVariant.length} key terms`
    }
  }
  
  /**
   * Get a human-readable explanation for the grading decision
   */
  static getGradingExplanation(result: ReturnType<typeof AutoGraderV2.gradeAnswer>): string {
    const { isCorrect, confidence } = result
    
    if (confidence >= 90) {
      return "Excellent match - all key terms found"
    } else if (confidence >= 75) {
      return isCorrect ? "Good match - most key terms found" : "Close, but missing some key terms"
    } else if (confidence >= 50) {
      return "Partial match - some key terms found"
    } else if (confidence >= 25) {
      return "Weak match - few key terms found"
    } else {
      return "Poor match - very few or no key terms found"
    }
  }
}