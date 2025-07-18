'use client'

import { useState, useEffect } from 'react'
import { getHeatmapData } from '@/lib/analytics-data'
import { Badge } from '@/components/ui/badge'

interface HeatmapData {
  date: string
  questions: number
  sessions: number
}

interface PracticeHeatmapProps {
  timeRange: string
}

export function PracticeHeatmap({ timeRange }: PracticeHeatmapProps) {
  const [data, setData] = useState<HeatmapData[]>([])
  const [hoveredDay, setHoveredDay] = useState<HeatmapData | null>(null)

  useEffect(() => {
    const loadData = async () => {
      try {
        const heatmapData = await getHeatmapData(timeRange)
        setData(Array.isArray(heatmapData) ? heatmapData : [])
      } catch (error) {
        console.error('Error loading heatmap data:', error)
        setData([])
      }
    }
    
    loadData()
  }, [timeRange])

  // Generate grid of days for the past year (52 weeks)
  const generateDayGrid = () => {
    const grid: (HeatmapData | null)[][] = []
    const today = new Date()
    const startDate = new Date(today)
    startDate.setDate(today.getDate() - 364) // 52 weeks ago
    
    // Start from Sunday
    while (startDate.getDay() !== 0) {
      startDate.setDate(startDate.getDate() - 1)
    }

    for (let week = 0; week < 53; week++) {
      const weekData: (HeatmapData | null)[] = []
      
      for (let day = 0; day < 7; day++) {
        const currentDate = new Date(startDate)
        currentDate.setDate(startDate.getDate() + week * 7 + day)
        
        if (currentDate <= today) {
          const dateStr = currentDate.toISOString().split('T')[0]
          const dayData = data.find(d => d.date === dateStr)
          
          weekData.push(dayData || { date: dateStr, questions: 0, sessions: 0 })
        } else {
          weekData.push(null)
        }
      }
      
      grid.push(weekData)
    }
    
    return grid
  }

  const getIntensityClass = (questions: number) => {
    if (questions === 0) return 'bg-gray-100 hover:bg-gray-200'
    if (questions < 5) return 'bg-green-100 hover:bg-green-200'
    if (questions < 10) return 'bg-green-200 hover:bg-green-300'
    if (questions < 20) return 'bg-green-300 hover:bg-green-400'
    return 'bg-green-500 hover:bg-green-600'
  }

  const getIntensityLevel = (questions: number) => {
    if (questions === 0) return 'No practice'
    if (questions < 5) return 'Light practice'
    if (questions < 10) return 'Moderate practice'
    if (questions < 20) return 'Heavy practice'
    return 'Very heavy practice'
  }

  const dayGrid = generateDayGrid()
  const totalQuestions = data.reduce((sum, d) => sum + d.questions, 0)
  const totalSessions = data.reduce((sum, d) => sum + d.sessions, 0)
  const activeDays = data.filter(d => d.questions > 0).length

  return (
    <div className="space-y-6">
      {/* Stats Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="text-center">
          <div className="text-2xl font-bold text-gray-900">{totalQuestions}</div>
          <div className="text-sm text-gray-600">Questions answered</div>
        </div>
        <div className="text-center">
          <div className="text-2xl font-bold text-gray-900">{totalSessions}</div>
          <div className="text-sm text-gray-600">Practice sessions</div>
        </div>
        <div className="text-center">
          <div className="text-2xl font-bold text-gray-900">{activeDays}</div>
          <div className="text-sm text-gray-600">Active days</div>
        </div>
        <div className="text-center">
          <div className="text-2xl font-bold text-gray-900">
            {activeDays > 0 ? Math.round(totalQuestions / activeDays) : 0}
          </div>
          <div className="text-sm text-gray-600">Avg questions/day</div>
        </div>
      </div>

      {/* Heatmap */}
      <div className="relative">
        <div className="text-sm text-gray-600 mb-4">
          Practice activity over the past year
        </div>
        
        <div className="overflow-x-auto">
          <div className="inline-block min-w-full">
            {/* Month labels */}
            <div className="flex mb-2 text-xs text-gray-500">
              {['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((month, i) => (
                <div key={month} className="w-8 text-center" style={{ marginLeft: i * 4 * 12 + 20 }}>
                  {month}
                </div>
              ))}
            </div>
            
            {/* Day labels */}
            <div className="flex">
              <div className="flex flex-col text-xs text-gray-500 mr-2">
                <div className="h-3"></div>
                <div className="h-3 leading-3">Mon</div>
                <div className="h-3"></div>
                <div className="h-3 leading-3">Wed</div>
                <div className="h-3"></div>
                <div className="h-3 leading-3">Fri</div>
                <div className="h-3"></div>
              </div>
              
              {/* Grid */}
              <div className="flex gap-1">
                {dayGrid.map((week, weekIndex) => (
                  <div key={weekIndex} className="flex flex-col gap-1">
                    {week.map((day, dayIndex) => (
                      <div
                        key={`${weekIndex}-${dayIndex}`}
                        className={`w-3 h-3 rounded-sm border border-gray-200 cursor-pointer transition-colors ${
                          day ? getIntensityClass(day.questions) : 'bg-gray-50'
                        }`}
                        onMouseEnter={() => day && setHoveredDay(day)}
                        onMouseLeave={() => setHoveredDay(null)}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Tooltip */}
        {hoveredDay && (
          <div className="absolute z-10 bg-gray-900 text-white text-xs rounded p-2 pointer-events-none"
               style={{ 
                 left: '50%', 
                 top: '100%',
                 transform: 'translateX(-50%)',
                 marginTop: '8px'
               }}>
            <div className="font-medium">
              {new Date(hoveredDay.date).toLocaleDateString('en-US', { 
                weekday: 'long', 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
              })}
            </div>
            <div className="text-gray-300">
              {hoveredDay.questions} questions answered
            </div>
            <div className="text-gray-300">
              {hoveredDay.sessions} practice sessions
            </div>
            <div className="text-gray-300">
              {getIntensityLevel(hoveredDay.questions)}
            </div>
          </div>
        )}

        {/* Legend */}
        <div className="flex items-center justify-between mt-4">
          <div className="text-xs text-gray-500">
            Less
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded-sm bg-gray-100 border border-gray-200"></div>
            <div className="w-3 h-3 rounded-sm bg-green-100 border border-gray-200"></div>
            <div className="w-3 h-3 rounded-sm bg-green-200 border border-gray-200"></div>
            <div className="w-3 h-3 rounded-sm bg-green-300 border border-gray-200"></div>
            <div className="w-3 h-3 rounded-sm bg-green-500 border border-gray-200"></div>
          </div>
          <div className="text-xs text-gray-500">
            More
          </div>
        </div>
      </div>
    </div>
  )
}