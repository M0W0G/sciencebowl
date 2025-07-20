'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { 
  CheckCircle, 
  XCircle, 
  AlertCircle,
  RotateCcw,
  Eye,
  EyeOff
} from 'lucide-react'
import { AutoGraderV2 } from '@/lib/auto-grader-v2'

interface ShortAnswerInputProps {
  correctAnswer: string
  onResponse: (isCorrect: boolean) => void
  disabled?: boolean
  hasResponded?: boolean
  userResponse?: 'correct' | 'incorrect' | null
}

export function ShortAnswerInput({ 
  correctAnswer, 
  onResponse, 
  disabled = false,
  hasResponded = false,
  userResponse = null
}: ShortAnswerInputProps) {
  const [userAnswer, setUserAnswer] = useState('')
  const [gradingResult, setGradingResult] = useState<ReturnType<typeof AutoGraderV2.gradeAnswer> | null>(null)
  const [showCorrectAnswer, setShowCorrectAnswer] = useState(false)
  const [hasSubmitted, setHasSubmitted] = useState(false)
  const [manualOverride, setManualOverride] = useState<boolean | null>(null)

  // Reset state when moving to a new question
  useEffect(() => {
    if (!hasResponded) {
      setUserAnswer('')
      setGradingResult(null)
      setShowCorrectAnswer(false)
      setHasSubmitted(false)
      setManualOverride(null)
    }
  }, [hasResponded, correctAnswer])

  const handleSubmit = () => {
    if (!userAnswer.trim()) return

    const result = AutoGraderV2.gradeAnswer(userAnswer, correctAnswer)
    setGradingResult(result)
    setHasSubmitted(true)
    setShowCorrectAnswer(true)
    
    // Don't automatically call onResponse - wait for user confirmation
    // onResponse(result.isCorrect)
  }

  const handleManualOverride = (isCorrect: boolean) => {
    setManualOverride(isCorrect)
    // Don't call onResponse immediately - wait for Continue button
  }

  const handleRetry = () => {
    setUserAnswer('')
    setGradingResult(null)
    setShowCorrectAnswer(false)
    setHasSubmitted(false)
    setManualOverride(null)
  }

  const getResultColor = () => {
    if (manualOverride !== null) {
      return manualOverride ? 'text-green-600' : 'text-red-600'
    }
    if (gradingResult) {
      return gradingResult.isCorrect ? 'text-green-600' : 'text-red-600'
    }
    return 'text-gray-600'
  }

  const getResultIcon = () => {
    if (manualOverride !== null) {
      return manualOverride ? <CheckCircle className="w-5 h-5 text-green-600" /> : <XCircle className="w-5 h-5 text-red-600" />
    }
    if (gradingResult) {
      return gradingResult.isCorrect ? <CheckCircle className="w-5 h-5 text-green-600" /> : <XCircle className="w-5 h-5 text-red-600" />
    }
    return <AlertCircle className="w-5 h-5 text-gray-600" />
  }

  const getResultText = () => {
    if (manualOverride !== null) {
      return manualOverride ? 'Marked as Correct (Manual Override)' : 'Marked as Incorrect (Manual Override)'
    }
    if (gradingResult) {
      return gradingResult.isCorrect ? 'Auto-graded as Correct' : 'Auto-graded as Incorrect'
    }
    return ''
  }

  // If user has already responded and we're showing the results
  if (hasResponded && userResponse !== null) {
    const isCorrect = userResponse === 'correct'
    return (
      <div className="space-y-4">
        <div className={`border p-4 rounded-lg ${isCorrect ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
          <div className="flex items-center gap-2 mb-2">
            {isCorrect ? (
              <CheckCircle className="w-5 h-5 text-green-600" />
            ) : (
              <XCircle className="w-5 h-5 text-red-600" />
            )}
            <span className={`font-semibold ${isCorrect ? 'text-green-800' : 'text-red-800'}`}>
              {isCorrect ? 'Correct' : 'Incorrect'}
            </span>
          </div>
          {gradingResult && (
            <div className="text-sm text-gray-600 mb-2">
              Your answer: &quot;{gradingResult.normalizedUser || userAnswer}&quot;
            </div>
          )}
        </div>
        
        <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg">
          <div className="flex items-center gap-2 mb-2">
            <Eye className="w-5 h-5 text-blue-600" />
            <span className="font-semibold text-blue-800">Correct Answer:</span>
          </div>
          <p className="text-blue-700 text-lg">{correctAnswer}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {!hasSubmitted ? (
        // Answer input phase
        <div className="space-y-4">
          <div>
            <Label htmlFor="userAnswer" className="text-base font-medium">
              Type your answer:
            </Label>
            <div className="flex gap-2 mt-2">
              <Input
                id="userAnswer"
                value={userAnswer}
                onChange={(e) => setUserAnswer(e.target.value)}
                placeholder="Enter your answer here..."
                disabled={disabled}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && userAnswer.trim()) {
                    handleSubmit()
                  }
                }}
                className="flex-1"
              />
              <Button 
                onClick={handleSubmit}
                disabled={disabled || !userAnswer.trim()}
              >
                Submit
              </Button>
            </div>
          </div>
        </div>
      ) : (
        // Results and manual override phase
        <div className="space-y-4">
          {/* Auto-grading result */}
          {gradingResult && (
            <Card className={`${gradingResult.isCorrect ? 'bg-green-50 border-green-200' : 'bg-orange-50 border-orange-200'}`}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      {getResultIcon()}
                      <span className={`font-semibold ${getResultColor()}`}>
                        {getResultText()}
                      </span>
                    </div>
                    
                    <div className="text-sm space-y-1">
                      <div><strong>Your answer:</strong> &quot;{userAnswer}&quot;</div>
                      <div><strong>Expected:</strong> &quot;{correctAnswer}&quot;</div>
                    </div>
                  </div>
                  
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleRetry}
                    className="ml-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Correct answer display */}
          {showCorrectAnswer && (
            <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <Eye className="w-5 h-5 text-blue-600" />
                <span className="font-semibold text-blue-800">Correct Answer:</span>
              </div>
              <p className="text-blue-700 text-lg">{correctAnswer}</p>
            </div>
          )}

          {/* Continue button and override options */}
          {gradingResult && !hasResponded && (
            <div className="space-y-3">
              {/* Main continue button */}
              <div className="flex justify-center">
                <Button
                  onClick={() => onResponse(manualOverride !== null ? manualOverride : gradingResult.isCorrect)}
                  disabled={disabled}
                  variant={manualOverride !== null ? "outline" : "default"}
                >
                  Continue
                </Button>
              </div>
              
              {/* Manual override - subtle text link */}
              {!manualOverride && !gradingResult.isCorrect && (
                <div className="text-center">
                  <button
                    onClick={() => handleManualOverride(true)}
                    disabled={disabled}
                    className="text-sm text-blue-600 hover:text-blue-800 underline transition-colors"
                  >
                    My answer was correct
                  </button>
                </div>
              )}
              
              {/* If auto-graded as correct but user wants to mark as incorrect */}
              {!manualOverride && gradingResult.isCorrect && (
                <div className="text-center">
                  <button
                    onClick={() => handleManualOverride(false)}
                    disabled={disabled}
                    className="text-sm text-gray-500 hover:text-gray-700 underline transition-colors"
                  >
                    Actually, I was wrong
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Manual override confirmation */}
          {manualOverride !== null && (
            <div className={`p-3 rounded-lg text-center text-sm ${
              manualOverride 
                ? 'bg-green-100 border border-green-200 text-green-800' 
                : 'bg-red-100 border border-red-200 text-red-800'
            }`}>
              ✓ Manual override applied - marked as {manualOverride ? 'correct' : 'incorrect'}
            </div>
          )}
        </div>
      )}
    </div>
  )
}