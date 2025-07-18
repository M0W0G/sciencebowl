'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';

interface Question {
  id: string;
  prompt: string;
  answer: string;
  questionType: 'TOSSUP' | 'BONUS' | 'MULTIPLE_CHOICE' | 'SHORT_ANSWER';
  difficulty: 'EASY' | 'MEDIUM' | 'HARD' | 'VERY_HARD';
  category: {
    name: string;
    topicPath: string;
  };
  sourceSet?: string;
  year?: number;
  metadata?: any;
}

interface BonusQuestionPart {
  id: string;
  partText: string;
  answer: string;
  pointValue: number;
  partNumber: number;
}

const DifficultyBadge = ({ difficulty }: { difficulty: Question['difficulty'] }) => {
  const colors = {
    EASY: 'bg-green-100 text-green-800',
    MEDIUM: 'bg-yellow-100 text-yellow-800', 
    HARD: 'bg-orange-100 text-orange-800',
    VERY_HARD: 'bg-red-100 text-red-800'
  };
  
  return (
    <span className={`px-2 py-1 rounded text-xs font-medium ${colors[difficulty]}`}>
      {difficulty}
    </span>
  );
};

const QuestionTypeDisplay = ({ question }: { question: Question }) => {
  const [showAnswer, setShowAnswer] = useState(false);
  
  if (question.questionType === 'TOSSUP') {
    return (
      <div className="border rounded-lg p-4 mb-4 bg-blue-50">
        <div className="flex items-center gap-2 mb-2">
          <span className="font-bold text-blue-700">TOSSUP</span>
          <DifficultyBadge difficulty={question.difficulty} />
          <span className="text-sm text-gray-600">{question.category.name}</span>
        </div>
        
        <div className="mb-3">
          <p className="text-gray-800 leading-relaxed">{question.prompt}</p>
        </div>
        
        <div className="flex gap-2">
          <Button 
            onClick={() => setShowAnswer(!showAnswer)}
            variant="outline"
            size="sm"
          >
            {showAnswer ? 'Hide Answer' : 'Show Answer'}
          </Button>
        </div>
        
        {showAnswer && (
          <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded">
            <span className="font-semibold text-green-800">Answer: </span>
            <span className="text-green-700">{question.answer}</span>
          </div>
        )}
        
        {question.sourceSet && (
          <div className="mt-2 text-xs text-gray-500">
            Source: {question.sourceSet} ({question.year})
          </div>
        )}
      </div>
    );
  }
  
  if (question.questionType === 'BONUS') {
    return (
      <div className="border rounded-lg p-4 mb-4 bg-purple-50">
        <div className="flex items-center gap-2 mb-2">
          <span className="font-bold text-purple-700">BONUS</span>
          <DifficultyBadge difficulty={question.difficulty} />
          <span className="text-sm text-gray-600">{question.category.name}</span>
        </div>
        
        <div className="mb-3">
          <p className="text-gray-800 leading-relaxed">{question.prompt}</p>
        </div>
        
        <div className="space-y-2">
          <div className="text-sm font-medium text-purple-700">Bonus Parts:</div>
          {/* In a real implementation, you'd fetch bonus parts from the API */}
          <div className="text-sm text-gray-600">
            [Bonus parts would be displayed here for multi-part questions]
          </div>
        </div>
        
        <div className="flex gap-2 mt-3">
          <Button 
            onClick={() => setShowAnswer(!showAnswer)}
            variant="outline"
            size="sm"
          >
            {showAnswer ? 'Hide Answer' : 'Show Answer'}
          </Button>
        </div>
        
        {showAnswer && (
          <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded">
            <span className="font-semibold text-green-800">Answer: </span>
            <span className="text-green-700">{question.answer}</span>
          </div>
        )}
      </div>
    );
  }
  
  return (
    <div className="border rounded-lg p-4 mb-4 bg-gray-50">
      <div className="flex items-center gap-2 mb-2">
        <span className="font-bold text-gray-700">{question.questionType}</span>
        <DifficultyBadge difficulty={question.difficulty} />
        <span className="text-sm text-gray-600">{question.category.name}</span>
      </div>
      
      <div className="mb-3">
        <p className="text-gray-800 leading-relaxed">{question.prompt}</p>
      </div>
      
      <div className="flex gap-2">
        <Button 
          onClick={() => setShowAnswer(!showAnswer)}
          variant="outline"
          size="sm"
        >
          {showAnswer ? 'Hide Answer' : 'Show Answer'}
        </Button>
      </div>
      
      {showAnswer && (
        <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded">
          <span className="font-semibold text-green-800">Answer: </span>
          <span className="text-green-700">{question.answer}</span>
        </div>
      )}
    </div>
  );
};

export default function TestQuestionsPage() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchQuestions();
  }, []);

  const fetchQuestions = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/questions/sample');
      if (!response.ok) {
        throw new Error('Failed to fetch questions');
      }
      const data = await response.json();
      setQuestions(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto p-4">
        <div className="text-center">Loading questions...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto p-4">
        <div className="text-center text-red-600">Error: {error}</div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4">
      <div className="mb-6">
        <h1 className="text-2xl font-bold mb-2">Question Type Differentiation Test</h1>
        <p className="text-gray-600">
          This page demonstrates how different question types are displayed in the UI.
        </p>
      </div>
      
      <div className="space-y-4">
        {questions.map((question) => (
          <QuestionTypeDisplay key={question.id} question={question} />
        ))}
      </div>
      
      {questions.length === 0 && (
        <div className="text-center text-gray-500 py-8">
          No questions found. Make sure the import was successful.
        </div>
      )}
    </div>
  );
}