'use client'

import { useEffect, useState } from 'react'
import { useUser } from '@auth0/nextjs-auth0/client'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { 
  Lock, 
  BarChart3, 
  Brain, 
  Users, 
  Trophy,
  Target,
  TrendingUp,
  Sparkles
} from 'lucide-react'

interface AuthGuardProps {
  children: React.ReactNode
  feature: 'analytics' | 'adaptive' | 'teams'
}

const featureConfig = {
  analytics: {
    icon: BarChart3,
    title: 'Analytics Dashboard',
    description: 'Track your progress and performance',
    benefits: [
      'View detailed performance metrics',
      'Track your learning progress over time',
      'Identify strengths and areas for improvement',
      'Compare scores across different categories'
    ],
    color: 'text-blue-600'
  },
  adaptive: {
    icon: Brain,
    title: 'Adaptive Practice',
    description: 'Personalized learning that adapts to you',
    benefits: [
      'AI-powered question selection',
      'Difficulty that adjusts to your level',
      'Personalized learning paths',
      'Smart review scheduling'
    ],
    color: 'text-purple-600',
    note: 'Regular practice is always available without an account'
  },
  teams: {
    icon: Users,
    title: 'Teams & Classrooms',
    description: 'Collaborate and compete with others',
    benefits: [
      'Join or create study groups',
      'Complete assignments from teachers',
      'Track team performance',
      'Participate in competitions'
    ],
    color: 'text-green-600'
  }
}

export function AuthGuard({ children, feature }: AuthGuardProps) {
  const { user, isLoading } = useUser()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Don't render anything until mounted to avoid hydration issues
  if (!mounted || isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  // If user is authenticated, show the protected content
  if (user) {
    return <>{children}</>
  }

  // If not authenticated, show the sign-up prompt
  const config = featureConfig[feature]
  const Icon = config.icon

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 py-12">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
        <Card className="shadow-xl">
          <CardHeader className="text-center pb-8">
            <div className="flex justify-center mb-4">
              <div className={`p-4 rounded-full bg-gray-100 ${config.color}`}>
                <Icon className="w-12 h-12" />
              </div>
            </div>
            <CardTitle className="text-3xl font-bold mb-2">
              {config.title}
            </CardTitle>
            <CardDescription className="text-lg">
              {config.description}
            </CardDescription>
          </CardHeader>
          
          <CardContent className="space-y-6">
            <div className="text-center">
              <Lock className="w-8 h-8 text-gray-400 mx-auto mb-3" />
              <h3 className="text-xl font-semibold mb-2">Sign In Required</h3>
              <p className="text-gray-600 mb-6">
                Create a free account or sign in to access this feature and start improving your Science Bowl performance!
              </p>
              {(config as any).note && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
                  <p className="text-sm text-blue-800">
                    💡 <strong>Note:</strong> {(config as any).note}. <a href="/practice" className="underline font-medium">Try regular practice here</a>.
                  </p>
                </div>
              )}
            </div>

            <div className="bg-gray-50 rounded-lg p-6">
              <h4 className="font-semibold mb-3 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-yellow-500" />
                What you'll get:
              </h4>
              <ul className="space-y-3">
                {config.benefits.map((benefit, index) => (
                  <li key={index} className="flex items-start gap-3">
                    <Target className="w-5 h-5 text-green-500 mt-0.5 flex-shrink-0" />
                    <span className="text-gray-700">{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 pt-4">
              <Button 
                className="flex-1" 
                size="lg"
                onClick={() => window.location.href = '/api/auth/login?returnTo=' + encodeURIComponent(window.location.pathname)}
              >
                Sign In
              </Button>
              <Button 
                variant="outline" 
                className="flex-1" 
                size="lg"
                onClick={() => window.location.href = '/api/auth/login?screen_hint=signup&returnTo=' + encodeURIComponent(window.location.pathname)}
              >
                Create Account
              </Button>
            </div>

            <div className="text-center">
              <p className="text-sm text-gray-500">
                Join thousands of students improving their Science Bowl performance
              </p>
              <div className="flex justify-center gap-4 mt-3">
                <Badge variant="secondary" className="text-xs">
                  <Trophy className="w-3 h-3 mr-1" />
                  Free Forever
                </Badge>
                <Badge variant="secondary" className="text-xs">
                  <TrendingUp className="w-3 h-3 mr-1" />
                  No Credit Card Required
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}