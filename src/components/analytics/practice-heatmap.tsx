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
  userId?: string
}

export function PracticeHeatmap({ timeRange, userId }: PracticeHeatmapProps) {
  const [data, setData] = useState<HeatmapData[]>([])
  const [hoveredDay, setHoveredDay] = useState<HeatmapData | null>(null)

  useEffect(() => {
    const loadData = async () => {
      try {
        const heatmapData = await getHeatmapData(timeRange, userId)
        setData(Array.isArray(heatmapData) ? heatmapData : [])
      } catch (error) {
        console.error('Error loading heatmap data:', error)
        setData([])
      }
    }
    
    loadData()
  }, [timeRange, userId])

  // Generate grid of days based on time range
  const generateDayGrid = () => {
    const grid: (HeatmapData | null)[][] = []
    const today = new Date()
    
    // Calculate days based on time range
    const getDaysCount = () => {
      switch (timeRange) {
        case 'today': return 1
        case '7d': return 7
        case '30d': return 30
        case '90d': return 90
        case '1y': return 365
        default: return 30
      }
    }
    
    const daysCount = getDaysCount()
    
    // For today, show single day
    if (timeRange === 'today') {
      const todayStr = today.toISOString().split('T')[0]
      const todayData = data.find(d => d.date === todayStr)
      return [[todayData || { date: todayStr, questions: 0, sessions: 0 }]]
    }
    
    // For other ranges, show as weeks  
    const rangeStartDate = new Date(today)
    rangeStartDate.setDate(today.getDate() - (daysCount - 1)) // Include today in the count
    rangeStartDate.setHours(0, 0, 0, 0) // Start at beginning of day
    
    // For grid alignment, start from Sunday of the week containing our start date
    const gridStartDate = new Date(rangeStartDate)
    while (gridStartDate.getDay() !== 0) {
      gridStartDate.setDate(gridStartDate.getDate() - 1)
    }

    // Calculate how many weeks we need to show
    const daysBetween = Math.ceil((today.getTime() - gridStartDate.getTime()) / (24 * 60 * 60 * 1000))
    const totalWeeks = Math.ceil(daysBetween / 7)
    
    for (let week = 0; week < totalWeeks; week++) {
      const weekData: (HeatmapData | null)[] = []
      
      for (let day = 0; day < 7; day++) {
        const currentDate = new Date(gridStartDate)
        currentDate.setDate(gridStartDate.getDate() + week * 7 + day)
        
        // Only show days within our time range and not in the future
        if (currentDate >= rangeStartDate && currentDate <= today) {
          const dateStr = currentDate.toISOString().split('T')[0]
          const dayData = data.find(d => d.date === dateStr)
          weekData.push(dayData || { date: dateStr, questions: 0, sessions: 0 })
        } else {
          weekData.push(null) // Empty space for alignment
        }
      }
      
      // Only add weeks that have at least one day of data
      if (weekData.some(day => day !== null)) {
        grid.push(weekData)
      }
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
  
  // Calculate stats from the actually displayed data (filtered by time range)
  const displayedData = dayGrid.flat().filter(day => day !== null) as HeatmapData[]
  const totalQuestions = displayedData.reduce((sum, d) => sum + d.questions, 0)
  const totalSessions = displayedData.reduce((sum, d) => sum + d.sessions, 0)
  const activeDays = displayedData.filter(d => d.questions > 0).length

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
          Practice activity over the past {timeRange === 'today' ? 'day' : timeRange === '7d' ? '7 days' : timeRange === '30d' ? '30 days' : timeRange === '90d' ? '90 days' : 'year'}
        </div>
        
        <div className={`${timeRange === 'today' ? 'flex justify-center' : 'overflow-x-auto'}`}>
          <div className={`${timeRange === 'today' ? '' : 'inline-block min-w-max'}`}>
            {/* Month labels - only show for year view with proper spacing */}
            {timeRange === '1y' && (
              <div className="flex mb-2 text-xs text-gray-500 ml-8">
                {(() => {
                  const totalWeeks = dayGrid.length
                  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
                  
                  // Calculate approximate month positions (4.33 weeks per month)
                  return months.map((month, i) => {
                    const weekPosition = Math.floor((i * totalWeeks) / 12)
                    return (
                      <div 
                        key={month} 
                        className="text-center flex-shrink-0" 
                        style={{ 
                          width: `${Math.max(24, totalWeeks * 4 / 12)}px`,
                          marginLeft: i === 0 ? '0' : '0'
                        }}
                      >
                        {month}
                      </div>
                    )
                  })
                })()
                }
              </div>
            )}
            
            {/* Day labels and grid container */}
            <div className="flex">
              {/* Day labels - only show for multi-day views */}
              {timeRange !== 'today' && (
                <div className="flex flex-col text-xs text-gray-500 mr-2 flex-shrink-0">
                  <div className="h-3"></div>
                  <div className="h-3 leading-3">Mon</div>
                  <div className="h-3"></div>
                  <div className="h-3 leading-3">Wed</div>
                  <div className="h-3"></div>
                  <div className="h-3 leading-3">Fri</div>
                  <div className="h-3"></div>
                </div>
              )}
              
              {/* Grid */}
              {timeRange === 'today' ? (
                // Special layout for today - single large box
                <div className="flex justify-center items-center w-full">
                  {dayGrid[0]?.map((day, dayIndex) => {
                    if (!day) return null
                    return (
                      <div
                        key={`today-${dayIndex}`}
                        className="w-20 h-20 rounded-xl border-2 border-gray-300 cursor-pointer transition-all hover:scale-105 hover:shadow-lg flex flex-col items-center justify-center bg-white"
                        style={{ 
                          backgroundColor: day.questions === 0 ? '#f8fafc' : 
                            day.questions < 5 ? '#dcfce7' :
                            day.questions < 10 ? '#bbf7d0' :
                            day.questions < 20 ? '#86efac' : '#22c55e'
                        }}
                        onMouseEnter={() => setHoveredDay(day)}
                        onMouseLeave={() => setHoveredDay(null)}
                      >
                        <div className="text-lg font-bold text-gray-800">
                          {day.questions}
                        </div>
                        <div className="text-xs text-gray-600">
                          questions
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                // Regular grid for other time ranges
                <div className="flex gap-1">
                  {dayGrid.map((week, weekIndex) => (
                    <div key={weekIndex} className="flex flex-col gap-1">
                      {week.map((day, dayIndex) => {
                        if (!day) return <div key={`${weekIndex}-${dayIndex}`} className="w-3 h-3" />
                        return (
                          <div
                            key={`${weekIndex}-${dayIndex}`}
                            className={`w-3 h-3 rounded-sm border border-gray-200 cursor-pointer transition-colors ${
                              getIntensityClass(day.questions)
                            }`}
                            onMouseEnter={() => setHoveredDay(day)}
                            onMouseLeave={() => setHoveredDay(null)}
                          />
                        )
                      })}
                    </div>
                  ))}
                </div>
              )}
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