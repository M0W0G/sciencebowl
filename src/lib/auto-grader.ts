import { distance } from 'fastest-levenshtein'

/**
 * Auto-grader for short answer questions using string similarity
 */
export class AutoGrader {
  /**
   * Parse Science Bowl answer format to extract acceptable answers
   * Handles formats like:
   * - "Arshile Gorky (accept Vostanik Adoyan before it is mentioned)"
   * - "DNA or deoxyribonucleic acid"
   * - "mitosis; accept cell division"
   * - "Spain <ES>" (country with code)
   * - "Washington [George Washington]" (with brackets)
   */
  private static parseAcceptableAnswers(answer: string): string[] {
    const answers: string[] = []
    
    // First, handle angle brackets <> and square brackets [] by extracting content before them
    let cleanedAnswer = answer
    
    // Extract answer before angle brackets (e.g., "Spain <ES>" -> "Spain")
    const angleMatch = answer.match(/^([^<]+)</)
    if (angleMatch) {
      answers.push(angleMatch[1].trim())
      // Also add the content in angle brackets as alternative
      const codeMatch = answer.match(/<([^>]+)>/)
      if (codeMatch) {
        answers.push(codeMatch[1].trim())
      }
    }
    
    // Extract answer before square brackets (e.g., "Washington [George Washington]")
    const squareMatch = answer.match(/^([^[]+)\[/)
    if (squareMatch) {
      answers.push(squareMatch[1].trim())
      // Also add the content in square brackets as alternative
      const bracketMatch = answer.match(/\[([^\]]+)\]/)
      if (bracketMatch) {
        answers.push(bracketMatch[1].trim())
      }
    }
    
    // Remove angle brackets and square brackets for further processing
    cleanedAnswer = cleanedAnswer.replace(/<[^>]+>/g, '').replace(/\[[^\]]+\]/g, '').trim()
    
    // Extract main answer (before parentheses or semicolon)
    const mainAnswer = cleanedAnswer.split(/[;(]/)[0].trim()
    if (mainAnswer) {
      answers.push(mainAnswer)
    }
    
    // Extract "or" alternatives from main answer
    const orAlternatives = mainAnswer.split(/\s+or\s+/i)
    orAlternatives.forEach(alt => {
      if (alt.trim() && alt.trim() !== mainAnswer) answers.push(alt.trim())
    })
    
    // Extract "accept" alternatives
    const acceptMatch = cleanedAnswer.match(/accept\s+([^)]+)/i)
    if (acceptMatch) {
      const acceptedAnswers = acceptMatch[1].split(/\s+or\s+|,\s*|;\s*/i)
      acceptedAnswers.forEach(accepted => {
        const cleanAccepted = accepted.replace(/before.*$/i, '').trim()
        if (cleanAccepted) answers.push(cleanAccepted)
      })
    }
    
    // Extract parenthetical alternatives (but not "accept" or "before" clauses)
    const parenMatch = cleanedAnswer.match(/\(([^)]+)\)/)
    if (parenMatch && !parenMatch[1].toLowerCase().includes('accept') && !parenMatch[1].toLowerCase().includes('before')) {
      const parenAnswers = parenMatch[1].split(/\s+or\s+|,\s*|;\s*/i)
      parenAnswers.forEach(paren => {
        if (paren.trim()) answers.push(paren.trim())
      })
    }
    
    // Always include the full original answer as a fallback
    answers.push(answer)
    
    console.log('Parsed acceptable answers:', [...new Set(answers)])
    return [...new Set(answers)] // Remove duplicates
  }

  /**
   * Normalize text for comparison by removing extra whitespace, punctuation, and converting to lowercase
   */
  private static normalizeText(text: string): string {
    return text
      .toLowerCase()
      .trim()
      // Remove common punctuation but keep hyphens and apostrophes in words
      .replace(/[.,;:!?()[\]{}"""'']/g, '')
      // Replace multiple whitespace with single space
      .replace(/\s+/g, ' ')
      // Only remove articles at the beginning of the answer
      .replace(/^(a|an|the)\s+/i, '')
      // Clean up extra spaces
      .replace(/\s+/g, ' ')
      .trim()
  }

  /**
   * Calculate similarity ratio between two strings (0-100%)
   */
  private static calculateSimilarity(str1: string, str2: string): number {
    if (str1 === str2) return 100
    if (str1.length === 0 || str2.length === 0) return 0

    const maxLength = Math.max(str1.length, str2.length)
    const editDistance = distance(str1, str2)
    
    // Convert to percentage similarity
    return Math.max(0, (1 - editDistance / maxLength) * 100)
  }

  /**
   * Check if the user's answer is likely correct
   * Returns { isCorrect: boolean, confidence: number, similarity: number }
   */
  static gradeAnswer(userAnswer: string, correctAnswer: string, threshold: number = 80): {
    isCorrect: boolean
    confidence: number
    similarity: number
    normalizedUser: string
    normalizedCorrect: string
  } {
    console.log('=== AUTO-GRADER DEBUG ===')
    console.log('User answer:', userAnswer)
    console.log('Correct answer:', correctAnswer)
    
    // First, parse acceptable answers from Science Bowl format
    const acceptableAnswers = this.parseAcceptableAnswers(correctAnswer)
    console.log('Acceptable answers:', acceptableAnswers)
    
    // Normalize user answer
    const normalizedUser = this.normalizeText(userAnswer)
    console.log('Normalized user:', normalizedUser)
    
    // Handle empty inputs
    if (!normalizedUser) {
      return {
        isCorrect: false,
        confidence: 0,
        similarity: 0,
        normalizedUser,
        normalizedCorrect: this.normalizeText(correctAnswer)
      }
    }

    // Check against all acceptable answers and take the best match
    let bestMatch = {
      isCorrect: false,
      confidence: 0,
      similarity: 0,
      normalizedCorrect: ''
    }

    for (const acceptableAnswer of acceptableAnswers) {
      const normalizedAcceptable = this.normalizeText(acceptableAnswer)
      
      if (!normalizedAcceptable) continue
      
      // Check for exact match first (case-insensitive)
      if (normalizedUser === normalizedAcceptable) {
        console.log('Exact match found!')
        return {
          isCorrect: true,
          confidence: 100,
          similarity: 100,
          normalizedUser,
          normalizedCorrect: normalizedAcceptable
        }
      }

      // Calculate similarity
      const similarity = this.calculateSimilarity(normalizedUser, normalizedAcceptable)
      
      console.log(`Comparing "${normalizedUser}" vs "${normalizedAcceptable}": similarity=${similarity}%`)
      
      // For short answers (less than 15 characters), require higher similarity
      const minLength = Math.min(normalizedUser.length, normalizedAcceptable.length)
      const adjustedThreshold = minLength < 15 ? Math.max(threshold, 90) : threshold
      
      console.log(`Min length: ${minLength}, Adjusted threshold: ${adjustedThreshold}`)
      
      // Calculate confidence based on various factors
      let confidence = similarity
      
      // Check if one answer contains the other (but penalize if too short)
      const containsCheck = normalizedAcceptable.includes(normalizedUser) || normalizedUser.includes(normalizedAcceptable)
      if (containsCheck) {
        const lengthRatio = Math.min(normalizedUser.length, normalizedAcceptable.length) / Math.max(normalizedUser.length, normalizedAcceptable.length)
        if (lengthRatio > 0.7) {
          confidence = Math.max(confidence, 85)
        }
      }
      
      // Word-based matching for longer answers
      const words1 = normalizedUser.split(' ').filter(w => w.length > 2)
      const words2 = normalizedAcceptable.split(' ').filter(w => w.length > 2)
      
      if (words1.length > 0 && words2.length > 0) {
        const matchingWords = words1.filter(word => words2.includes(word))
        const wordMatchRatio = matchingWords.length / Math.min(words1.length, words2.length)
        
        // Require more word matches for confidence
        if (wordMatchRatio >= 0.8 && similarity > 70) {
          confidence = Math.max(confidence, similarity + 10)
        }
      }
      
      // Update best match if this is better
      if (confidence > bestMatch.confidence) {
        bestMatch = {
          isCorrect: confidence >= adjustedThreshold,
          confidence: Math.round(confidence),
          similarity: Math.round(similarity),
          normalizedCorrect: normalizedAcceptable
        }
      }
    }

    console.log('Best match:', bestMatch)
    console.log('Final decision: isCorrect =', bestMatch.isCorrect)
    console.log('=== END DEBUG ===')
    
    return {
      isCorrect: bestMatch.isCorrect,
      confidence: bestMatch.confidence,
      similarity: bestMatch.similarity,
      normalizedUser,
      normalizedCorrect: bestMatch.normalizedCorrect || this.normalizeText(correctAnswer)
    }
  }

  /**
   * Get a human-readable explanation for the grading decision
   */
  static getGradingExplanation(result: ReturnType<typeof AutoGrader.gradeAnswer>): string {
    const { isCorrect, confidence, similarity } = result

    if (similarity === 100) {
      return "Exact match found!"
    }
    
    if (isCorrect) {
      if (confidence >= 95) {
        return "Very close match - likely correct"
      } else if (confidence >= 85) {
        return "Good match - probably correct"
      } else {
        return "Acceptable match - appears correct"
      }
    } else {
      if (similarity >= 60) {
        return "Similar but likely has errors"
      } else if (similarity >= 30) {
        return "Some similarities but probably incorrect"
      } else {
        return "Very different from expected answer"
      }
    }
  }
}