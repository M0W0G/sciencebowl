'use client'

import { useState, useMemo, useEffect } from 'react'
import { ChevronDown, ChevronRight, Search, BookOpen, Filter } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { type Topic } from '@/types/categories'
import { cn } from '@/lib/utils'

interface TopicNodeProps {
  topic: Topic
  level: number
  searchTerm: string
  expandedTopics: Set<string>
  onToggleExpand: (id: string) => void
  onTopicSelect: (topic: Topic) => void
}

function TopicNode({ 
  topic, 
  level, 
  searchTerm, 
  expandedTopics, 
  onToggleExpand, 
  onTopicSelect 
}: TopicNodeProps) {
  const isExpanded = expandedTopics.has(topic.id)
  const hasChildren = topic.children && topic.children.length > 0
  const indent = level * 20

  // Filter children based on search term
  const filteredChildren = useMemo(() => {
    if (!topic.children || !searchTerm) return topic.children || []
    
    return topic.children.filter(child => 
      child.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (child.children && child.children.some(grandchild => 
        grandchild.name.toLowerCase().includes(searchTerm.toLowerCase())
      ))
    )
  }, [topic.children, searchTerm])

  // Show this node if it matches search or has matching children
  const shouldShow = useMemo(() => {
    if (!searchTerm) return true
    
    const nameMatches = topic.name.toLowerCase().includes(searchTerm.toLowerCase())
    const hasMatchingChildren = topic.children?.some(child => 
      child.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (child.children && child.children.some(grandchild => 
        grandchild.name.toLowerCase().includes(searchTerm.toLowerCase())
      ))
    )
    
    return nameMatches || hasMatchingChildren
  }, [topic, searchTerm])

  if (!shouldShow) return null

  return (
    <div className="select-none">
      <div 
        className={cn(
          "flex items-center py-2 px-3 rounded-md cursor-pointer transition-colors duration-200",
          "hover:bg-blue-50 hover:text-blue-700",
          "group"
        )}
        style={{ paddingLeft: `${12 + indent}px` }}
        onClick={() => onTopicSelect(topic)}
      >
        {hasChildren && (
          <button
            onClick={(e) => {
              e.stopPropagation()
              onToggleExpand(topic.id)
            }}
            className="mr-2 p-0.5 rounded-sm hover:bg-blue-100 transition-colors"
            aria-label={isExpanded ? 'Collapse' : 'Expand'}
          >
            {isExpanded ? (
              <ChevronDown className="w-4 h-4 text-gray-500" />
            ) : (
              <ChevronRight className="w-4 h-4 text-gray-500" />
            )}
          </button>
        )}
        
        {!hasChildren && (
          <div className="w-6 mr-2 flex justify-center">
            <div className="w-2 h-2 bg-gray-300 rounded-full group-hover:bg-blue-400 transition-colors" />
          </div>
        )}
        
        <span className={cn(
          "font-medium text-sm flex-1",
          level === 0 && "text-gray-900 font-semibold",
          level === 1 && "text-gray-800",
          level >= 2 && "text-gray-700",
          searchTerm && topic.name.toLowerCase().includes(searchTerm.toLowerCase()) && "bg-yellow-100"
        )}>
          {topic.name}
        </span>
        
        {topic.questionCount !== undefined && topic.questionCount > 0 && (
          <span className="text-xs text-blue-600 bg-blue-50 px-2 py-1 rounded-full ml-2">
            {topic.questionCount}
          </span>
        )}
        
        {topic.description && (
          <span className="text-xs text-gray-500 ml-2 hidden lg:block">
            {topic.description}
          </span>
        )}
      </div>
      
      {hasChildren && isExpanded && (
        <div className="ml-2">
          {filteredChildren.map((child) => (
            <TopicNode
              key={child.id}
              topic={child}
              level={level + 1}
              searchTerm={searchTerm}
              expandedTopics={expandedTopics}
              onToggleExpand={onToggleExpand}
              onTopicSelect={onTopicSelect}
            />
          ))}
        </div>
      )}
    </div>
  )
}

interface TopicNavigationProps {
  onTopicSelect?: (topic: Topic) => void
  className?: string
}

export function TopicNavigation({ onTopicSelect, className }: TopicNavigationProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const [expandedTopics, setExpandedTopics] = useState<Set<string>>(new Set())
  const [showOnlyLeaves, setShowOnlyLeaves] = useState(false)
  const [topics, setTopics] = useState<Topic[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchCategories()
  }, [])

  const fetchCategories = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/categories')
      if (!response.ok) {
        throw new Error('Failed to fetch categories')
      }
      const data = await response.json()
      setTopics(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load categories')
    } finally {
      setLoading(false)
    }
  }

  const handleToggleExpand = (id: string) => {
    setExpandedTopics(prev => {
      const newSet = new Set(prev)
      if (newSet.has(id)) {
        newSet.delete(id)
      } else {
        newSet.add(id)
      }
      return newSet
    })
  }

  const handleTopicSelect = (topic: Topic) => {
    onTopicSelect?.(topic)
  }

  const handleExpandAll = () => {
    const allIds = new Set<string>()
    
    const collectIds = (topics: Topic[]) => {
      topics.forEach(topic => {
        if (topic.children && topic.children.length > 0) {
          allIds.add(topic.id)
          collectIds(topic.children)
        }
      })
    }
    
    collectIds(topics)
    setExpandedTopics(allIds)
  }

  const handleCollapseAll = () => {
    setExpandedTopics(new Set())
  }

  // Filter topics based on search term and leaf-only setting
  const filteredTopics = useMemo(() => {
    if (!searchTerm && !showOnlyLeaves) return topics
    
    const filterTopics = (topics: Topic[]): Topic[] => {
      return topics.filter(topic => {
        if (showOnlyLeaves && topic.children && topic.children.length > 0) {
          return false
        }
        
        if (!searchTerm) return true
        
        const nameMatches = topic.name.toLowerCase().includes(searchTerm.toLowerCase())
        const hasMatchingChildren = topic.children?.some(child => 
          child.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (child.children && child.children.some(grandchild => 
            grandchild.name.toLowerCase().includes(searchTerm.toLowerCase())
          ))
        )
        
        return nameMatches || hasMatchingChildren
      })
    }
    
    return filterTopics(topics)
  }, [searchTerm, showOnlyLeaves, topics])

  return (
    <div className={cn("bg-white border border-gray-200 rounded-lg shadow-sm", className)}>
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center space-x-2 mb-3">
          <BookOpen className="w-5 h-5 text-blue-600" />
          <h2 className="text-lg font-semibold text-gray-900">Question Topics</h2>
        </div>
        
        {/* Search */}
        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search topics..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>
        
        {/* Controls */}
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center space-x-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleExpandAll}
              className="h-7 px-2 text-xs"
            >
              Expand All
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCollapseAll}
              className="h-7 px-2 text-xs"
            >
              Collapse All
            </Button>
          </div>
          
          <button
            onClick={() => setShowOnlyLeaves(!showOnlyLeaves)}
            className={cn(
              "flex items-center space-x-1 px-2 py-1 rounded-md transition-colors",
              showOnlyLeaves 
                ? "bg-blue-100 text-blue-700" 
                : "text-gray-600 hover:bg-gray-100"
            )}
          >
            <Filter className="w-3 h-3" />
            <span>Leaf topics only</span>
          </button>
        </div>
      </div>
      
      {/* Topic Tree */}
      <div className="max-h-96 overflow-y-auto p-2">
        {loading ? (
          <div className="text-center py-8 text-gray-500">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
            <p className="text-sm">Loading categories...</p>
          </div>
        ) : error ? (
          <div className="text-center py-8 text-red-500">
            <p className="text-sm">{error}</p>
            <Button 
              onClick={fetchCategories}
              variant="outline"
              size="sm"
              className="mt-2"
            >
              Retry
            </Button>
          </div>
        ) : filteredTopics.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <Search className="w-8 h-8 mx-auto mb-2 text-gray-300" />
            <p className="text-sm">No topics found matching "{searchTerm}"</p>
          </div>
        ) : (
          <div className="space-y-1">
            {filteredTopics.map((topic) => (
              <TopicNode
                key={topic.id}
                topic={topic}
                level={0}
                searchTerm={searchTerm}
                expandedTopics={expandedTopics}
                onToggleExpand={handleToggleExpand}
                onTopicSelect={handleTopicSelect}
              />
            ))}
          </div>
        )}
      </div>
      
      {/* Footer */}
      <div className="px-4 py-2 border-t border-gray-200 bg-gray-50 rounded-b-lg">
        <p className="text-xs text-gray-500">
          {topics.length} main categories • Click any topic to explore questions
        </p>
      </div>
    </div>
  )
}