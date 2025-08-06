'use client';

import { useState, useEffect } from 'react';
import { useUser } from '@auth0/nextjs-auth0/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { AuthGuard } from '@/components/auth-guard';
import { Brain, Target, TrendingUp, Zap, Eye, CheckCircle, XCircle } from 'lucide-react';

interface AdaptiveSession {
  session_id: string;
  user_ability: number;
  confidence_level: string;
  target_success_rate: number;
  questions_served: number;
}

interface Question {
  question_id: string;
  prompt: string;
  answer: string;
  difficulty: string;
  category_name: string;
  predicted_success_rate?: number;
}

interface UserAbility {
  global_ability: number;
  category_abilities: Record<string, {
    theta: number;
    confidence: number;
    question_count: number;
  }>;
  confidence_level: string;
}

export default function AdaptivePracticePage() {
  const { user, isLoading } = useUser();
  const [session, setSession] = useState<AdaptiveSession | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [userAbility, setUserAbility] = useState<UserAbility | null>(null);
  const [loading, setLoading] = useState(false);
  const [showAnswer, setShowAnswer] = useState(false);
  const [points, setPoints] = useState(0);
  const [streak, setStreak] = useState(0);
  const [sessionCategoriesPracticed, setSessionCategoriesPracticed] = useState<Set<string>>(new Set());
  
  // Get adaptive service URL from environment variable
  const adaptiveServiceUrl = process.env.NEXT_PUBLIC_ADAPTIVE_SERVICE_URL || 'http://localhost:8001';

  // Fetch user ability on load
  useEffect(() => {
    if (user?.sub) {
      fetchUserAbility(user.sub);
    }
  }, [user]);

  const fetchUserAbility = async (userId: string) => {
    try {
      const response = await fetch(`${adaptiveServiceUrl}/api/v1/adaptive/ability/${userId}`);
      if (response.ok) {
        const ability = await response.json();
        setUserAbility(ability.ability_state); // Extract ability_state from response
      }
    } catch (error) {
      console.error('Failed to fetch user ability:', error);
    }
  };

  const startAdaptiveSession = async () => {
    if (!user?.sub) return;
    
    setLoading(true);
    try {
      const response = await fetch(`${adaptiveServiceUrl}/api/v1/adaptive/session/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user.sub,
          target_categories: ['Biology', 'Chemistry', 'Physics', 'Other Science'],
          learning_objectives: {
            target_success_rate: 0.75,
            minimize_weak_areas: true,
            session_length: 20
          },
          algorithm_config: {
            difficulty_tolerance: 0.5,
            variety_weight: 0.2
          }
        })
      });

      if (response.ok) {
        const sessionData = await response.json();
        setSession(sessionData);
        // Reset session-specific state
        setPoints(0);
        setStreak(0);
        setSessionCategoriesPracticed(new Set());
        await getNextQuestion(sessionData.session_id);
      } else {
        alert('Failed to start adaptive session');
      }
    } catch (error) {
      console.error('Error starting session:', error);
      alert('Error starting adaptive session');
    } finally {
      setLoading(false);
    }
  };

  const getNextQuestion = async (sessionId: string) => {
    if (!user?.sub) return;
    
    setLoading(true);
    try {
      const response = await fetch(`${adaptiveServiceUrl}/api/v1/adaptive/question/next`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: sessionId,
          user_id: user.sub
        })
      });
      if (response.ok) {
        const responseData = await response.json();
        const question = {
          ...responseData.question,
          predicted_success_rate: responseData.metadata?.predicted_success_rate || 0.5
        };
        setCurrentQuestion(question);
        setShowAnswer(false);
      } else {
        alert('No more questions available');
      }
    } catch (error) {
      console.error('Error getting next question:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleShowAnswer = () => {
    setShowAnswer(true);
  };

  const handleUserResponse = async (response: 'correct' | 'incorrect') => {
    if (!session || !currentQuestion || loading) return;

    const isCorrect = response === 'correct';

    setLoading(true);
    try {
      const apiResponse = await fetch(`${adaptiveServiceUrl}/api/v1/adaptive/response/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: session.session_id,
          question_id: currentQuestion.question_id,
          user_id: user?.sub,
          response: response === 'correct' ? 'self-reported-correct' : 'self-reported-incorrect',
          is_correct: isCorrect,
          response_time_ms: 15000 // TODO: Track actual response time
        })
      });

      if (apiResponse.ok) {
        const result = await apiResponse.json();
        
        // Update points and streak
        if (result.points_earned) {
          setPoints(prev => prev + result.points_earned);
        }
        if (result.is_correct) {
          setStreak(prev => prev + 1);
        } else {
          setStreak(0);
        }

        // Update session state and category tracking
        if (currentQuestion?.category_name) {
          setSessionCategoriesPracticed(prev => new Set([...prev, currentQuestion.category_name]));
        }
        
        setSession(prev => prev ? {
          ...prev,
          questions_served: (prev.questions_served || 0) + 1,
          user_ability: result.new_ability || prev.user_ability
        } : null);

        // Refresh user ability and proceed to next question
        if (user?.sub) {
          await fetchUserAbility(user.sub);
        }
        
        // Automatically proceed to next question after a brief delay
        setTimeout(() => {
          getNextQuestion(session.session_id);
        }, 500); // 0.5 second delay to show the response was recorded
      } else {
        // Handle API errors
        const errorData = await apiResponse.json().catch(() => ({ detail: 'Unknown error' }));
        console.error('API Error:', apiResponse.status, errorData);
        alert(`Error submitting response: ${errorData.detail || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Error submitting response:', error);
    } finally {
      setLoading(false);
    }
  };

  const nextQuestion = () => {
    if (session) {
      getNextQuestion(session.session_id);
    }
  };

  if (isLoading) return <div>Loading...</div>;

  return (
    <AuthGuard feature="adaptive">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-4 flex items-center gap-2">
          <Brain className="text-blue-600" />
          Adaptive Practice
        </h1>
        <p className="text-gray-600">
          AI-powered personalized learning that adapts to your skill level using advanced IRT algorithms.
        </p>
      </div>

      {/* User Ability Overview */}
      {userAbility && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="text-green-600" />
              Your Learning Profile
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">
                  {userAbility.global_ability?.toFixed(2) || 'N/A'}
                </div>
                <div className="text-sm text-gray-600">Overall Ability</div>
              </div>
              <div className="text-center">
                <Badge variant="outline" className="text-lg px-3 py-1">
                  {userAbility.confidence_level}
                </Badge>
                <div className="text-sm text-gray-600 mt-1">Confidence Level</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Session Status */}
      {session && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="text-orange-600" />
              Session Progress
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center">
                <div className="text-xl font-bold text-blue-600">{session.questions_served || 0}</div>
                <div className="text-sm text-gray-600">Questions</div>
              </div>
              <div className="text-center">
                <div className="text-xl font-bold text-green-600">{points}</div>
                <div className="text-sm text-gray-600">Points</div>
              </div>
              <div className="text-center">
                <div className="text-xl font-bold text-purple-600">{streak}</div>
                <div className="text-sm text-gray-600">Streak</div>
              </div>
              <div className="text-center">
                <div className="text-xl font-bold text-orange-600">
                  {sessionCategoriesPracticed.size}
                </div>
                <div className="text-sm text-gray-600">Categories</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Question Display */}
      {currentQuestion && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Question</CardTitle>
            <CardDescription className="flex items-center gap-4">
              <Badge variant="outline">{currentQuestion.difficulty}</Badge>
              <Badge variant="secondary">{currentQuestion.category_name}</Badge>
              <span className="text-sm text-gray-600">
                Predicted Success: {((currentQuestion.predicted_success_rate || 0.5) * 100).toFixed(0)}%
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {/* Question */}
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-lg leading-relaxed">{currentQuestion.prompt}</p>
              </div>

              {/* Answer Section */}
              <div className="space-y-4">
                {showAnswer ? (
                  <div className="bg-green-50 border border-green-200 p-4 rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <CheckCircle className="w-5 h-5 text-green-600" />
                      <span className="font-semibold text-green-800">Answer:</span>
                    </div>
                    <p className="text-green-700 text-lg">{currentQuestion.answer}</p>
                  </div>
                ) : (
                  <Button 
                    onClick={handleShowAnswer}
                    className="w-full"
                    size="lg"
                  >
                    <Eye className="w-5 h-5 mr-2" />
                    Show Answer
                  </Button>
                )}

                {/* User Response Buttons */}
                {showAnswer && (
                  <div className="space-y-3">
                    <div className="flex gap-4 justify-center">
                      <Button
                        variant="default"
                        onClick={() => handleUserResponse('correct')}
                        disabled={loading}
                        className="flex items-center gap-2"
                      >
                        {loading ? (
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        ) : (
                          <CheckCircle className="w-5 h-5" />
                        )}
                        I got it right
                      </Button>
                      <Button
                        variant="destructive"
                        onClick={() => handleUserResponse('incorrect')}
                        disabled={loading}
                        className="flex items-center gap-2"
                      >
                        {loading ? (
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        ) : (
                          <XCircle className="w-5 h-5" />
                        )}
                        I got it wrong
                      </Button>
                    </div>
                    
                    {/* Loading indicator when submitting response */}
                    {loading && (
                      <div className="text-center text-sm text-gray-600">
                        Recording your response and selecting next question...
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Start Session Button */}
      {!session && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="text-yellow-600" />
              Ready for Adaptive Practice?
            </CardTitle>
            <CardDescription>
              Start a personalized practice session that adapts to your learning level in real-time.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={startAdaptiveSession} 
              disabled={loading}
              className="w-full"
              size="lg"
            >
              {loading ? 'Starting Session...' : 'Start Adaptive Practice'}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
    </AuthGuard>
  );
}