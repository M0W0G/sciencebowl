/**
 * Background Job System for IRT Calibration
 * 
 * This module provides a simple in-memory job queue for handling
 * automatic question recalibration without external dependencies.
 * 
 * In production, consider using Redis-based queues like Bull/BullMQ.
 */

import { IRTCalibrator, CalibrationResult } from './irt-calibration'

export interface JobResult {
  success: boolean
  error?: string
  data?: any
  completedAt: Date
  duration: number
}

export interface Job {
  id: string
  type: 'irt-calibration' | 'batch-calibration'
  priority: 'low' | 'medium' | 'high'
  data: any
  createdAt: Date
  startedAt?: Date
  completedAt?: Date
  result?: JobResult
  retryCount: number
  maxRetries: number
}

class BackgroundJobQueue {
  private jobs: Map<string, Job> = new Map()
  private isProcessing = false
  private processingInterval: NodeJS.Timeout | null = null
  private calibrator = new IRTCalibrator()

  constructor() {
    this.startProcessing()
  }

  /**
   * Add a job to the queue
   */
  addJob(
    type: Job['type'], 
    data: any, 
    priority: Job['priority'] = 'medium',
    maxRetries: number = 3
  ): string {
    const jobId = `${type}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    
    const job: Job = {
      id: jobId,
      type,
      priority,
      data,
      createdAt: new Date(),
      retryCount: 0,
      maxRetries
    }

    this.jobs.set(jobId, job)
    
    console.log(`Job queued: ${jobId} (${type})`)
    return jobId
  }

  /**
   * Add single question calibration job
   */
  addCalibrationJob(questionId: string, priority: Job['priority'] = 'medium'): string {
    return this.addJob('irt-calibration', { questionId }, priority)
  }

  /**
   * Add batch calibration job
   */
  addBatchCalibrationJob(
    questionIds?: string[], 
    maxQuestions: number = 50,
    priority: Job['priority'] = 'low'
  ): string {
    return this.addJob('batch-calibration', { questionIds, maxQuestions }, priority)
  }

  /**
   * Start background job processing
   */
  private startProcessing(): void {
    if (this.processingInterval) return

    this.processingInterval = setInterval(async () => {
      if (this.isProcessing) return
      
      await this.processNextJob()
    }, 5000) // Process jobs every 5 seconds

    console.log('Background job processing started')
  }

  /**
   * Stop background job processing
   */
  stopProcessing(): void {
    if (this.processingInterval) {
      clearInterval(this.processingInterval)
      this.processingInterval = null
    }
    console.log('Background job processing stopped')
  }

  /**
   * Process the next job in queue
   */
  private async processNextJob(): Promise<void> {
    if (this.isProcessing) return

    // Get next job by priority and creation time
    const pendingJobs = Array.from(this.jobs.values())
      .filter(job => !job.completedAt && !job.startedAt)
      .sort((a, b) => {
        // Priority order: high -> medium -> low
        const priorityOrder = { high: 3, medium: 2, low: 1 }
        const priorityDiff = priorityOrder[b.priority] - priorityOrder[a.priority]
        
        if (priorityDiff !== 0) return priorityDiff
        
        // Then by creation time (oldest first)
        return a.createdAt.getTime() - b.createdAt.getTime()
      })

    const nextJob = pendingJobs[0]
    if (!nextJob) return

    this.isProcessing = true
    nextJob.startedAt = new Date()

    console.log(`Processing job: ${nextJob.id} (${nextJob.type})`)

    try {
      const startTime = Date.now()
      let result: any

      switch (nextJob.type) {
        case 'irt-calibration':
          result = await this.processSingleCalibration(nextJob.data.questionId)
          break
          
        case 'batch-calibration':
          result = await this.processBatchCalibration(
            nextJob.data.questionIds,
            nextJob.data.maxQuestions
          )
          break
          
        default:
          throw new Error(`Unknown job type: ${nextJob.type}`)
      }

      const duration = Date.now() - startTime

      nextJob.result = {
        success: true,
        data: result,
        completedAt: new Date(),
        duration
      }
      nextJob.completedAt = new Date()

      console.log(`Job completed: ${nextJob.id} (${duration}ms)`)

    } catch (error) {
      const duration = Date.now() - nextJob.startedAt!.getTime()
      
      nextJob.result = {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        completedAt: new Date(),
        duration
      }

      // Retry logic
      if (nextJob.retryCount < nextJob.maxRetries) {
        nextJob.retryCount++
        nextJob.startedAt = undefined // Reset to allow retry
        console.log(`Job failed, will retry: ${nextJob.id} (attempt ${nextJob.retryCount}/${nextJob.maxRetries})`)
      } else {
        nextJob.completedAt = new Date()
        console.error(`Job failed permanently: ${nextJob.id}`, error)
      }
    }

    this.isProcessing = false
  }

  /**
   * Process single question calibration
   */
  private async processSingleCalibration(questionId: string): Promise<CalibrationResult | null> {
    return await this.calibrator.checkAndRecalibrateQuestion(questionId)
  }

  /**
   * Process batch calibration
   */
  private async processBatchCalibration(
    questionIds?: string[], 
    maxQuestions: number = 50
  ): Promise<CalibrationResult[]> {
    return await this.calibrator.batchRecalibrate(questionIds, maxQuestions)
  }

  /**
   * Get job status
   */
  getJobStatus(jobId: string): Job | null {
    return this.jobs.get(jobId) || null
  }

  /**
   * Get queue statistics
   */
  getQueueStats() {
    const allJobs = Array.from(this.jobs.values())
    
    return {
      total: allJobs.length,
      pending: allJobs.filter(job => !job.startedAt && !job.completedAt).length,
      processing: allJobs.filter(job => job.startedAt && !job.completedAt).length,
      completed: allJobs.filter(job => job.completedAt && job.result?.success).length,
      failed: allJobs.filter(job => job.completedAt && !job.result?.success).length,
      retrying: allJobs.filter(job => job.retryCount > 0 && !job.completedAt).length
    }
  }

  /**
   * Clear completed jobs older than specified time
   */
  cleanup(maxAge: number = 24 * 60 * 60 * 1000): number {
    const cutoff = new Date(Date.now() - maxAge)
    let cleaned = 0

    for (const [jobId, job] of this.jobs.entries()) {
      if (job.completedAt && job.completedAt < cutoff) {
        this.jobs.delete(jobId)
        cleaned++
      }
    }

    if (cleaned > 0) {
      console.log(`Cleaned up ${cleaned} old jobs`)
    }

    return cleaned
  }

  /**
   * Schedule periodic batch calibration
   */
  schedulePeriodicCalibration(): void {
    // Run batch calibration every hour
    setInterval(() => {
      this.addBatchCalibrationJob(undefined, 25, 'low')
      console.log('Scheduled periodic batch calibration')
    }, 60 * 60 * 1000) // 1 hour

    // Run cleanup every 6 hours
    setInterval(() => {
      this.cleanup()
    }, 6 * 60 * 60 * 1000) // 6 hours

    console.log('Periodic calibration scheduled')
  }
}

// Singleton instance
let jobQueue: BackgroundJobQueue | null = null

export function getJobQueue(): BackgroundJobQueue {
  if (!jobQueue) {
    jobQueue = new BackgroundJobQueue()
    jobQueue.schedulePeriodicCalibration()
  }
  return jobQueue
}

// Convenience functions
export function scheduleQuestionCalibration(questionId: string, priority: Job['priority'] = 'medium'): string {
  return getJobQueue().addCalibrationJob(questionId, priority)
}

export function scheduleBatchCalibration(questionIds?: string[], maxQuestions: number = 50): string {
  return getJobQueue().addBatchCalibrationJob(questionIds, maxQuestions, 'low')
}

export function getCalibrationJobStatus(jobId: string): Job | null {
  return getJobQueue().getJobStatus(jobId)
}

export function getCalibrationQueueStats() {
  return getJobQueue().getQueueStats()
}