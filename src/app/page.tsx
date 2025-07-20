'use client'

import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { 
  BookOpen, 
  TrendingUp, 
  Users, 
  Brain, 
  Target, 
  Award,
  ArrowRight,
  CheckCircle
} from 'lucide-react'

export default function HomePage() {
  const features = [
    {
      icon: Brain,
      title: 'AI-Powered Feedback',
      description: 'Get detailed explanations for every answer with our advanced AI system that adapts to your learning style.'
    },
    {
      icon: TrendingUp,
      title: 'Performance Analytics',
      description: 'Track your progress across categories, identify weak areas, and monitor improvement over time.'
    },
    {
      icon: Users,
      title: 'Team Collaboration',
      description: 'Join study groups, compete with classmates, and prepare together for competitions.'
    },
    {
      icon: Target,
      title: 'Targeted Practice',
      description: 'Focus on specific subjects and difficulty levels with our adaptive question system.'
    }
  ]

  const stats = [
    { number: '10,000+', label: 'Practice Questions' },
    { number: '95%', label: 'Success Rate' },
    { number: '500+', label: 'Students Helped' },
    { number: '50+', label: 'Competition Topics' }
  ]

  const benefits = [
    'Comprehensive question database covering all Science Bowl categories',
    'Detailed explanations and learning resources for every topic',
    'Real-time performance tracking and improvement suggestions',
    'Mobile-friendly interface for studying anywhere, anytime',
    'Team management tools for coaches and educators',
    'Regular content updates based on latest competition formats'
  ]

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative bg-gradient-to-br from-blue-50 to-gray-50 py-20 lg:py-32">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h1 className="text-4xl md:text-6xl font-bold text-gray-900 mb-6">
              Master Science Bowl
              <span className="text-blue-600 block">Competition</span>
            </h1>
            <p className="text-xl text-gray-600 mb-8 max-w-3xl mx-auto">
              The most comprehensive platform for Science Bowl preparation. Practice with thousands of questions, 
              get AI-powered feedback, and track your progress like never before.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/practice">
                <Button size="lg" className="text-lg px-8 py-3 w-full sm:w-auto">
                  Start Practicing
                  <ArrowRight className="ml-2 w-5 h-5" />
                </Button>
              </Link>
              <Link href="/practice/adaptive">
                <Button variant="outline" size="lg" className="text-lg px-8 py-3 w-full sm:w-auto">
                  View Demo
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map((stat, index) => (
              <div key={index} className="text-center">
                <div className="text-3xl md:text-4xl font-bold text-blue-600 mb-2">
                  {stat.number}
                </div>
                <div className="text-gray-600 font-medium">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              Why Choose ScienceBowl Prep?
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Our platform combines cutting-edge technology with proven educational methods 
              to give you the competitive edge you need.
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.map((feature, index) => {
              const Icon = feature.icon
              return (
                <div key={index} className="bg-white p-6 rounded-xl shadow-sm hover:shadow-md transition-shadow duration-300">
                  <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                    <Icon className="w-6 h-6 text-blue-600" />
                  </div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-3">
                    {feature.title}
                  </h3>
                  <p className="text-gray-600">
                    {feature.description}
                  </p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-6">
                Everything You Need to Excel
              </h2>
              <p className="text-xl text-gray-600 mb-8">
                From comprehensive practice questions to detailed analytics, 
                we provide all the tools you need to succeed in Science Bowl competitions.
              </p>
              <div className="space-y-4">
                {benefits.map((benefit, index) => (
                  <div key={index} className="flex items-start space-x-3">
                    <CheckCircle className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                    <span className="text-gray-700">{benefit}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-gradient-to-br from-primary-100 to-secondary-100 rounded-2xl p-8 lg:p-12">
              <div className="text-center">
                <Award className="w-16 h-16 text-blue-600 mx-auto mb-6" />
                <h3 className="text-2xl font-bold text-gray-900 mb-4">
                  Ready to Start?
                </h3>
                <p className="text-gray-600 mb-6">
                  Join thousands of students who have improved their Science Bowl performance 
                  with our platform.
                </p>
                <Link href="/practice">
                  <Button size="lg" className="w-full">
                    Create Free Account
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-blue-600">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-6">
            Start Your Journey to Science Bowl Success
          </h2>
          <p className="text-xl text-blue-100 mb-8">
            Get access to our comprehensive question database, AI feedback system, 
            and performance analytics. Start practicing today!
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/practice">
              <Button size="lg" variant="secondary" className="text-lg px-8 py-3 w-full sm:w-auto">
                Get Started Free
              </Button>
            </Link>
            <Button 
              size="lg" 
              variant="outline" 
              className="text-lg px-8 py-3 border-white text-white hover:bg-white hover:text-blue-600 w-full sm:w-auto"
              onClick={() => window.location.href = 'mailto:support@sciencebowlprep.com?subject=Contact%20Us'}
            >
              Contact Us
            </Button>
          </div>
        </div>
      </section>
    </div>
  )
}