/**
 * IRT Auto-Calibration System
 * 
 * This module implements automatic question difficulty calibration using
 * Item Response Theory (IRT) with the 3-Parameter Logistic (3PL) model.
 * 
 * Questions are recalibrated every 10 responses using Maximum Likelihood
 * Estimation to update difficulty, discrimination, and guessing parameters.
 */

import { PrismaClient } from '@prisma/client'
import * as math from 'mathjs'
import { logger } from '@/lib/logger'

const prisma = new PrismaClient()

export interface IRTParameters {
  difficulty: number      // b parameter (-4 to +4)
  discrimination: number  // a parameter (0.1 to 3.0) 
  guessing: number       // c parameter (0 to 0.5)
}

export interface ResponseData {
  isCorrect: boolean
  userAbility: number    // User's theta at time of response
  responseTimeMs?: number
}

export interface CalibrationResult {
  questionId: string
  oldParameters: IRTParameters
  newParameters: IRTParameters
  responseCount: number
  convergence: {
    iterations: number
    logLikelihood: number
    parameterChanges: IRTParameters
  }
  quality: {
    informationMax: number
    standardErrors: IRTParameters
    fitStatistics: {
      rmse: number
      correlation: number
    }
  }
}

export class IRTCalibrator {
  private readonly maxIterations = 100
  private readonly convergenceThreshold = 1e-6
  private readonly minResponses = 10
  private readonly maxResponses = 500 // For computational efficiency
  
  /**
   * Check if a question needs recalibration and perform it if necessary
   */
  async checkAndRecalibrateQuestion(questionId: string): Promise<CalibrationResult | null> {
    // Get current difficulty parameters and response count
    const difficulty = await prisma.questionDifficulty.findUnique({
      where: { questionId },
      include: {
        question: {
          select: { questionType: true }
        }
      }
    })

    if (!difficulty) {
      logger.warn(`No difficulty record found for question ${questionId}`, { questionId })
      return null
    }

    // Check if recalibration is needed (every 10 responses)
    if (difficulty.responseCount < this.minResponses || 
        difficulty.responseCount % 10 !== 0) {
      return null
    }

    logger.calibration(`Starting recalibration`, { 
      questionId, 
      responseCount: difficulty.responseCount 
    })

    // Get recent responses for calibration (limit to prevent computational overload)
    const responses = await this.getQuestionResponses(questionId, this.maxResponses)
    
    if (responses.length < this.minResponses) {
      logger.warn(`Insufficient responses for calibration`, { 
        questionId,
        responseCount: responses.length 
      })
      return null
    }

    // Current parameters
    const currentParams: IRTParameters = {
      difficulty: difficulty.irtDifficulty,
      discrimination: difficulty.discriminationIndex,
      guessing: difficulty.guessingParameter
    }

    // Perform IRT calibration
    const calibrationResult = await this.calibrateParameters(
      questionId,
      responses,
      currentParams,
      difficulty.question.questionType === 'MULTIPLE_CHOICE'
    )

    if (!calibrationResult) {
      logger.warn(`Calibration failed`, { questionId })
      return null
    }

    // Validate new parameters
    const validatedParams = this.validateParameters(
      calibrationResult.newParameters,
      difficulty.question.questionType === 'MULTIPLE_CHOICE'
    )

    // Update database with new parameters
    await prisma.questionDifficulty.update({
      where: { questionId },
      data: {
        irtDifficulty: validatedParams.difficulty,
        discriminationIndex: validatedParams.discrimination,
        guessingParameter: validatedParams.guessing,
        empiricalDifficulty: this.calculateEmpiricalDifficulty(responses),
        lastCalibrated: new Date(),
        calibrationStatus: 'calibrated'
      }
    })

    logger.calibration(`Successfully recalibrated question`, {
      questionId,
      oldParams: currentParams,
      newParams: validatedParams,
      responseCount: responses.length
    })

    return {
      ...calibrationResult,
      newParameters: validatedParams
    }
  }

  /**
   * Get recent responses for a question with user ability data
   */
  private async getQuestionResponses(questionId: string, limit: number): Promise<ResponseData[]> {
    // First get responses from adaptive system (has user ability data)
    const adaptiveResponses = await prisma.$queryRaw<Array<{
      is_correct: boolean
      user_ability_before: number
      response_time_ms: number
    }>>`
      SELECT is_correct, user_ability_before, response_time_ms
      FROM adaptive_responses ar
      WHERE ar.question_id = ${questionId}
      ORDER BY ar.responded_at DESC
      LIMIT ${Math.min(limit, 200)}
    `

    // If we need more responses, get from regular practice with estimated abilities
    let additionalNeeded = limit - adaptiveResponses.length
    let practiceResponses: Array<{
      is_correct: boolean
      user_ability_before: number
      response_time_ms: number
    }> = []

    if (additionalNeeded > 0) {
      practiceResponses = await prisma.$queryRaw`
        SELECT 
          aa.is_correct,
          COALESCE(aus.global_ability, 0.0) as user_ability_before,
          aa.response_time as response_time_ms
        FROM answer_attempts aa
        LEFT JOIN adaptive_user_states aus ON aa.user_id = aus.user_id
        WHERE aa.question_id = ${questionId}
          AND aa.attempted_at >= NOW() - INTERVAL '90 days'
        ORDER BY aa.attempted_at DESC
        LIMIT ${additionalNeeded}
      `
    }

    // Combine and format responses
    const allResponses = [
      ...adaptiveResponses.map(r => ({
        isCorrect: r.is_correct,
        userAbility: r.user_ability_before,
        responseTimeMs: r.response_time_ms
      })),
      ...practiceResponses.map(r => ({
        isCorrect: r.is_correct,
        userAbility: r.user_ability_before || 0.0,
        responseTimeMs: r.response_time_ms || undefined
      }))
    ]

    return allResponses.slice(0, limit)
  }

  /**
   * Calibrate IRT parameters using Maximum Likelihood Estimation
   */
  private async calibrateParameters(
    questionId: string,
    responses: ResponseData[],
    initialParams: IRTParameters,
    isMultipleChoice: boolean
  ): Promise<CalibrationResult | null> {
    try {
      const thetas = responses.map(r => r.userAbility)
      const scores = responses.map(r => r.isCorrect ? 1 : 0)
      
      // Use iterative optimization for parameter estimation
      let params = { ...initialParams }
      let logLikelihood = this.calculateLogLikelihood(thetas, scores, params)
      let bestParams = { ...params }
      let bestLL = logLikelihood
      
      const paramChanges: IRTParameters = {
        difficulty: 0,
        discrimination: 0,
        guessing: 0
      }

      for (let iteration = 0; iteration < this.maxIterations; iteration++) {
        // Calculate gradients and update parameters
        const gradients = this.calculateGradients(thetas, scores, params)
        const hessian = this.calculateHessian(thetas, scores, params)
        
        // Newton-Raphson update with step size control
        const stepSize = 0.1 / (1 + iteration * 0.01) // Decreasing step size
        
        const newParams = {
          difficulty: params.difficulty - stepSize * gradients.difficulty / Math.abs(hessian.difficulty),
          discrimination: Math.max(0.1, params.discrimination - stepSize * gradients.discrimination / Math.abs(hessian.discrimination)),
          guessing: isMultipleChoice ? 
            Math.max(0, Math.min(0.5, params.guessing - stepSize * gradients.guessing / Math.abs(hessian.guessing))) :
            0
        }
        
        // Calculate new log-likelihood
        const newLL = this.calculateLogLikelihood(thetas, scores, newParams)
        
        // Check for improvement
        if (newLL > bestLL) {
          bestParams = { ...newParams }
          bestLL = newLL
          
          // Calculate parameter changes
          paramChanges.difficulty = Math.abs(newParams.difficulty - params.difficulty)
          paramChanges.discrimination = Math.abs(newParams.discrimination - params.discrimination)
          paramChanges.guessing = Math.abs(newParams.guessing - params.guessing)
        }
        
        // Check convergence
        const maxChange = Math.max(
          Math.abs(newParams.difficulty - params.difficulty),
          Math.abs(newParams.discrimination - params.discrimination),
          Math.abs(newParams.guessing - params.guessing)
        )
        
        if (maxChange < this.convergenceThreshold) {
          break
        }
        
        params = { ...newParams }
      }

      // Calculate quality metrics
      const standardErrors = this.calculateStandardErrors(thetas, scores, bestParams)
      const fitStats = this.calculateFitStatistics(thetas, scores, bestParams)
      
      return {
        questionId,
        oldParameters: initialParams,
        newParameters: bestParams,
        responseCount: responses.length,
        convergence: {
          iterations: this.maxIterations,
          logLikelihood: bestLL,
          parameterChanges
        },
        quality: {
          informationMax: this.calculateMaxInformation(bestParams),
          standardErrors,
          fitStatistics: fitStats
        }
      }
      
    } catch (error) {
      logger.error(`Error calibrating question`, error, { questionId })
      return null
    }
  }

  /**
   * Calculate 3PL probability of correct response
   */
  private probability3PL(theta: number, params: IRTParameters): number {
    const { difficulty, discrimination, guessing } = params
    const exponent = -discrimination * (theta - difficulty)
    
    // Prevent overflow
    if (exponent > 50) return guessing
    if (exponent < -50) return 1.0
    
    return guessing + (1 - guessing) / (1 + Math.exp(exponent))
  }

  /**
   * Calculate log-likelihood for parameter estimation
   */
  private calculateLogLikelihood(thetas: number[], scores: number[], params: IRTParameters): number {
    let logLikelihood = 0
    
    for (let i = 0; i < thetas.length; i++) {
      const prob = this.probability3PL(thetas[i], params)
      const clampedProb = Math.max(1e-10, Math.min(1 - 1e-10, prob)) // Prevent log(0)
      
      if (scores[i] === 1) {
        logLikelihood += Math.log(clampedProb)
      } else {
        logLikelihood += Math.log(1 - clampedProb)
      }
    }
    
    return logLikelihood
  }

  /**
   * Calculate gradients for parameter optimization
   */
  private calculateGradients(thetas: number[], scores: number[], params: IRTParameters) {
    const gradients = { difficulty: 0, discrimination: 0, guessing: 0 }
    
    for (let i = 0; i < thetas.length; i++) {
      const theta = thetas[i]
      const score = scores[i]
      const prob = this.probability3PL(theta, params)
      const { difficulty, discrimination, guessing } = params
      
      const exp_term = Math.exp(-discrimination * (theta - difficulty))
      const denominator = 1 + exp_term
      
      // Partial derivatives
      const dP_db = -(1 - guessing) * discrimination * exp_term / (denominator * denominator)
      const dP_da = -(1 - guessing) * (theta - difficulty) * exp_term / (denominator * denominator)
      const dP_dc = 1 / denominator
      
      if (score === 1) {
        gradients.difficulty += dP_db / prob
        gradients.discrimination += dP_da / prob
        gradients.guessing += dP_dc / prob
      } else {
        gradients.difficulty -= dP_db / (1 - prob)
        gradients.discrimination -= dP_da / (1 - prob)
        gradients.guessing -= dP_dc / (1 - prob)
      }
    }
    
    return gradients
  }

  /**
   * Calculate approximate hessian diagonal for Newton-Raphson
   */
  private calculateHessian(thetas: number[], scores: number[], params: IRTParameters) {
    let hessian = { difficulty: 0, discrimination: 0, guessing: 0 }
    
    for (let i = 0; i < thetas.length; i++) {
      const prob = this.probability3PL(thetas[i], params)
      const info = prob * (1 - prob) // Fisher information approximation
      
      hessian.difficulty += info
      hessian.discrimination += info
      hessian.guessing += info
    }
    
    return hessian
  }

  /**
   * Calculate standard errors for parameter estimates
   */
  private calculateStandardErrors(thetas: number[], scores: number[], params: IRTParameters): IRTParameters {
    const info = this.calculateHessian(thetas, scores, params)
    
    return {
      difficulty: 1 / Math.sqrt(Math.max(info.difficulty, 1e-6)),
      discrimination: 1 / Math.sqrt(Math.max(info.discrimination, 1e-6)),
      guessing: 1 / Math.sqrt(Math.max(info.guessing, 1e-6))
    }
  }

  /**
   * Calculate fit statistics for quality assessment
   */
  private calculateFitStatistics(thetas: number[], scores: number[], params: IRTParameters) {
    let sumSquaredError = 0
    let sumObserved = 0
    let sumPredicted = 0
    let sumObservedSquared = 0
    let sumPredictedSquared = 0
    let sumProduct = 0
    
    for (let i = 0; i < thetas.length; i++) {
      const observed = scores[i]
      const predicted = this.probability3PL(thetas[i], params)
      const error = observed - predicted
      
      sumSquaredError += error * error
      sumObserved += observed
      sumPredicted += predicted
      sumObservedSquared += observed * observed
      sumPredictedSquared += predicted * predicted
      sumProduct += observed * predicted
    }
    
    const n = thetas.length
    const rmse = Math.sqrt(sumSquaredError / n)
    
    // Pearson correlation
    const numerator = n * sumProduct - sumObserved * sumPredicted
    const denominator = Math.sqrt(
      (n * sumObservedSquared - sumObserved * sumObserved) *
      (n * sumPredictedSquared - sumPredicted * sumPredicted)
    )
    const correlation = denominator > 0 ? numerator / denominator : 0
    
    return { rmse, correlation }
  }

  /**
   * Calculate maximum information for the item
   */
  private calculateMaxInformation(params: IRTParameters): number {
    const { discrimination, guessing } = params
    return (discrimination * discrimination * (1 - guessing)) / (4 * (1 + guessing))
  }

  /**
   * Calculate empirical difficulty (proportion correct)
   */
  private calculateEmpiricalDifficulty(responses: ResponseData[]): number {
    const correctCount = responses.filter(r => r.isCorrect).length
    return 1 - (correctCount / responses.length) // Higher values = more difficult
  }

  /**
   * Validate and constrain parameters to reasonable ranges
   */
  private validateParameters(params: IRTParameters, isMultipleChoice: boolean): IRTParameters {
    return {
      difficulty: Math.max(-4, Math.min(4, params.difficulty)),
      discrimination: Math.max(0.1, Math.min(3.0, params.discrimination)),
      guessing: isMultipleChoice ? 
        Math.max(0, Math.min(0.5, params.guessing)) : 
        0
    }
  }

  /**
   * Get questions that need recalibration
   */
  async getQuestionsNeedingCalibration(limit: number = 100): Promise<string[]> {
    const questions = await prisma.questionDifficulty.findMany({
      where: {
        OR: [
          { responseCount: { gte: this.minResponses, lte: this.maxResponses } },
          { 
            AND: [
              { responseCount: { gte: this.minResponses } },
              { lastCalibrated: { lt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } } // 1 week old
            ]
          }
        ]
      },
      where: {
        responseCount: {
          gte: this.minResponses
        }
      },
      orderBy: [
        { responseCount: 'desc' },
        { lastCalibrated: 'asc' }
      ],
      take: limit,
      select: { questionId: true }
    })

    return questions.map(q => q.questionId)
  }

  /**
   * Batch recalibrate multiple questions
   */
  async batchRecalibrate(questionIds?: string[], maxQuestions: number = 50): Promise<CalibrationResult[]> {
    const ids = questionIds || await this.getQuestionsNeedingCalibration(maxQuestions)
    const results: CalibrationResult[] = []
    
    logger.info(`Starting batch recalibration`, { questionCount: ids.length })
    
    for (const questionId of ids) {
      try {
        const result = await this.checkAndRecalibrateQuestion(questionId)
        if (result) {
          results.push(result)
        }
        
        // Small delay to prevent database overload
        await new Promise(resolve => setTimeout(resolve, 100))
        
      } catch (error) {
        logger.error(`Error in batch recalibration`, error, { questionId })
      }
    }
    
    logger.info(`Completed batch recalibration`, { 
      questionsUpdated: results.length,
      totalQuestions: ids.length 
    })
    return results
  }
}

/**
 * Record a response for potential recalibration
 */
export async function recordQuestionResponse(
  questionId: string,
  userId: string,
  isCorrect: boolean,
  userAbility: number,
  sessionType: 'practice' | 'adaptive' | 'assignment' = 'practice',
  sessionId?: string,
  responseTimeMs?: number
): Promise<void> {
  try {
    // For now, we'll use the existing tables and trigger recalibration check
    // In production, you'd want to use the question_responses table from the migration
    
    const calibrator = new IRTCalibrator()
    
    // Check if this response triggers recalibration
    await calibrator.checkAndRecalibrateQuestion(questionId)
    
  } catch (error) {
    logger.error('Error recording question response', error)
    // Don't throw - this shouldn't break the main flow
  }
}

// IRTCalibrator is already exported above