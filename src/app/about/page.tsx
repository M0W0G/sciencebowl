'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { 
  GraduationCap, 
  Code, 
  Brain, 
  Briefcase, 
  Heart,
  Github,
  Linkedin,
  Mail,
  ExternalLink,
  Building,
  Calendar,
  Copy,
  Check
} from 'lucide-react'

export default function AboutPage() {
  const [copied, setCopied] = useState(false)
  
  const copyEmail = async () => {
    await navigator.clipboard.writeText('bjcarr@ad.unc.edu')
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  
  const skills = [
    'Python', 'JavaScript', 'Java', 'SQL', 'TypeScript',
    'Django', 'Flask', 'Next.js', 'React', 'Node.js',
    'Machine Learning', 'Data Analysis', 'Automation'
  ]

  const experiences = [
    {
      title: 'Software Developer Intern',
      company: 'Wells Fargo',
      description: 'Developing automation and AI-driven financial reconciliation tools',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b3/Wells_Fargo_Bank.svg/1200px-Wells_Fargo_Bank.svg.png',
      current: true
    },
    {
      title: 'Software Developer Intern',
      company: 'UNC School of Medicine',
      description: 'Building internal tools and full-stack applications to support SOM and UNC Hospitals',
      logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d7/North_Carolina_Tar_Heels_logo.svg/1200px-North_Carolina_Tar_Heels_logo.svg.png',
      current: true
    }
  ]

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 py-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header Section */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            About the Creator
          </h1>
          <div className="w-24 h-1 bg-blue-600 mx-auto mb-8"></div>
        </div>

        {/* Main Info Card */}
        <Card className="mb-8 shadow-xl">
          <CardHeader className="text-center pb-8">
            <div className="flex justify-center mb-4">
              <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-blue-100">
                <img 
                  src="https://media.licdn.com/dms/image/v2/D4E03AQHbzyHsD-n-Cw/profile-displayphoto-shrink_400_400/profile-displayphoto-shrink_400_400/0/1730315214025?e=1756339200&v=beta&t=FRE5sqBXqVoF2y7KT3lv7YyZWkq48ZOSMiRQ4fcT2EI"
                  alt="Brendon Carroll"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
            <CardTitle className="text-3xl mb-2">Brendon Carroll</CardTitle>
            <p className="text-xl text-gray-600">
              Senior at UNC Chapel Hill
            </p>
            <div className="flex items-center justify-center gap-2 mt-3">
              <Badge variant="secondary" className="text-sm">
                <GraduationCap className="w-4 h-4 mr-1" />
                Statistics & Analytics
              </Badge>
              <Badge variant="secondary" className="text-sm">
                <Code className="w-4 h-4 mr-1" />
                Computer Science
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-6">

            {/* Current Experience */}
            <div>
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-blue-600" />
                Current Experience
              </h3>
              <div className="space-y-4">
                {experiences.map((exp, index) => (
                  <div key={index} className="border rounded-lg p-4 hover:border-blue-300 transition-colors">
                    <div className="flex items-start gap-3">
                      <div className="w-12 h-12 bg-white rounded-lg flex items-center justify-center p-1">
                        <img 
                          src={exp.logo} 
                          alt={`${exp.company} logo`}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="font-semibold text-gray-900">{exp.title}</h4>
                          {exp.current && (
                            <Badge className="bg-green-100 text-green-800 text-xs">
                              Current
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-gray-600 mb-1">{exp.company}</p>
                        <p className="text-sm text-gray-700">{exp.description}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Skills */}
            <div>
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Code className="w-5 h-5 text-blue-600" />
                Technical Skills
              </h3>
              <div className="flex flex-wrap gap-2">
                {skills.map((skill) => (
                  <Badge key={skill} variant="outline" className="text-sm">
                    {skill}
                  </Badge>
                ))}
              </div>
            </div>

            {/* About This Project */}
            <div className="bg-blue-50 rounded-lg p-6">
              <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                <Heart className="w-5 h-5 text-blue-600" />
                About ScienceBowl Prep
              </h3>
              <p className="text-gray-700 leading-relaxed mb-4">
                This platform was born from my passion for education technology and AI. I wanted to create a tool 
                that helps students prepare more effectively for Science Bowl competitions by leveraging adaptive 
                learning algorithms and personalized feedback. The platform uses advanced IRT (Item Response Theory) 
                models to adjust question difficulty based on each student&apos;s ability level, ensuring an optimal 
                learning experience.
              </p>
              <p className="text-sm text-gray-600">
                Built with Next.js, TypeScript, PostgreSQL, Redis, and Python-based AI services.
              </p>
            </div>

            {/* Connect Section */}
            <div className="border-t pt-6">
              <h3 className="text-lg font-semibold mb-4">Let&apos;s Connect</h3>
              <div className="flex flex-col sm:flex-row gap-3">
                <Button 
                  variant="outline" 
                  className="flex items-center gap-2"
                  onClick={() => window.open('https://www.linkedin.com/in/brendon-carroll-cs/', '_blank')}
                >
                  <Linkedin className="w-4 h-4" />
                  LinkedIn Profile
                  <ExternalLink className="w-3 h-3" />
                </Button>
                <Button 
                  variant="outline" 
                  className="flex items-center gap-2"
                  onClick={() => window.open('https://github.com/M0W0G', '_blank')}
                >
                  <Github className="w-4 h-4" />
                  GitHub
                  <ExternalLink className="w-3 h-3" />
                </Button>
                <Button 
                  variant="outline" 
                  className="flex items-center gap-2"
                  onClick={copyEmail}
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 text-green-600" />
                      Email Copied!
                    </>
                  ) : (
                    <>
                      <Mail className="w-4 h-4" />
                      Copy Email
                      <Copy className="w-3 h-3" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Footer */}
        <div className="text-center text-sm text-gray-600">
          <p>Thank you for using ScienceBowl Prep!</p>
        </div>
      </div>
    </div>
  )
}