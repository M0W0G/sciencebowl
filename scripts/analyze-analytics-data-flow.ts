#!/usr/bin/env tsx
/**
 * Analytics Data Flow Analysis
 * 
 * This script analyzes the codebase to understand how analytics components
 * determine whether to use real or dummy data.
 */

import fs from 'fs'
import path from 'path'

interface ComponentAnalysis {
  component: string
  file: string
  usesRealAPI: boolean
  usesDummyFallback: boolean
  dataSource: string
  fallbackBehavior: string
  consoleLogs: string[]
}

function analyzeFile(filePath: string): {
  usesRealAPI: boolean
  usesDummyFallback: boolean
  consoleLogs: string[]
  dataSource: string
  fallbackBehavior: string
} {
  const content = fs.readFileSync(filePath, 'utf8')
  
  // Check for real API usage
  const usesRealAPI = 
    content.includes('AnalyticsClient.') ||
    content.includes('fetch(') ||
    content.includes('/api/analytics')
  
  // Check for dummy data fallback
  const usesDummyFallback = 
    content.includes('generateDummyData') ||
    content.includes('dummy data') ||
    content.includes('cachedData')
  
  // Extract console.log messages about data usage
  const consoleLogs: string[] = []
  const consoleLogRegex = /console\.log\(['"`]([^'"`]*(?:dummy|real|fallback|data)[^'"`]*)['"``]/gi
  let match
  while ((match = consoleLogRegex.exec(content)) !== null) {
    consoleLogs.push(match[1])
  }
  
  // Determine data source pattern
  let dataSource = 'unknown'
  let fallbackBehavior = 'unknown'
  
  if (content.includes('getAnalyticsData')) {
    dataSource = 'getAnalyticsData function'
    if (content.includes('catch') && content.includes('dummy')) {
      fallbackBehavior = 'falls back to dummy on error'
    }
  } else if (content.includes('AnalyticsClient')) {
    dataSource = 'AnalyticsClient direct'
    fallbackBehavior = 'handled by AnalyticsClient'
  } else if (content.includes('generateDummyData')) {
    dataSource = 'dummy data only'
    fallbackBehavior = 'always dummy'
  }
  
  return {
    usesRealAPI,
    usesDummyFallback,
    consoleLogs,
    dataSource,
    fallbackBehavior
  }
}

function analyzeAnalyticsComponents(): ComponentAnalysis[] {
  const componentsDir = path.join(process.cwd(), 'src/components/analytics')
  const components: ComponentAnalysis[] = []
  
  if (!fs.existsSync(componentsDir)) {
    console.log('❌ Analytics components directory not found')
    return components
  }
  
  const files = fs.readdirSync(componentsDir).filter(f => f.endsWith('.tsx'))
  
  for (const file of files) {
    const filePath = path.join(componentsDir, file)
    const analysis = analyzeFile(filePath)
    
    components.push({
      component: file.replace('.tsx', '').replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
      file,
      ...analysis
    })
  }
  
  return components
}

function analyzeDataServiceFiles() {
  console.log('\n📊 ANALYZING DATA SERVICE FILES:')
  console.log('=' .repeat(50))
  
  const files = [
    'src/lib/analytics-data.ts',
    'src/lib/analytics-client.ts',
    'src/app/api/analytics/user/stats/route.ts'
  ]
  
  for (const file of files) {
    const filePath = path.join(process.cwd(), file)
    if (fs.existsSync(filePath)) {
      console.log(`\n📄 ${file}:`)
      const analysis = analyzeFile(filePath)
      
      console.log(`   • Uses Real API: ${analysis.usesRealAPI ? '✅' : '❌'}`)
      console.log(`   • Has Dummy Fallback: ${analysis.usesDummyFallback ? '✅' : '❌'}`)
      console.log(`   • Data Source Pattern: ${analysis.dataSource}`)
      console.log(`   • Fallback Behavior: ${analysis.fallbackBehavior}`)
      
      if (analysis.consoleLogs.length > 0) {
        console.log(`   • Console Messages:`)
        analysis.consoleLogs.forEach(log => console.log(`     - "${log}"`))
      }
    } else {
      console.log(`\n📄 ${file}: ❌ NOT FOUND`)
    }
  }
}

function generateTestingInstructions(components: ComponentAnalysis[]) {
  console.log('\n🧪 TESTING INSTRUCTIONS:')
  console.log('=' .repeat(50))
  
  console.log('\n1. 🌐 Browser Console Testing:')
  console.log('   • Open /analytics page in browser')
  console.log('   • Open Developer Console (F12)')
  console.log('   • Look for these console messages:')
  
  const allConsoleLogs = new Set<string>()
  components.forEach(comp => {
    comp.consoleLogs.forEach(log => allConsoleLogs.add(log))
  })
  
  if (allConsoleLogs.size > 0) {
    allConsoleLogs.forEach(log => {
      console.log(`     - "${log}"`)
    })
  } else {
    console.log('     - "Using dummy data for analytics"')
    console.log('     - "Using dummy heatmap data"')
    console.log('     - Any message containing "dummy"')
  }
  
  console.log('\n2. 🔍 Visual Data Inspection:')
  console.log('   • Check if numbers look realistic vs generated')
  console.log('   • Dummy data often has:')
  console.log('     - High, round numbers (1,000+ questions)')
  console.log('     - Perfect percentages (85.0%, 90.0%)')
  console.log('     - Many categories with data')
  console.log('     - Consistent daily activity in heatmap')
  
  console.log('\n3. 🔐 Authentication Testing:')
  console.log('   • Test logged out: Should see dummy data')
  console.log('   • Test logged in with no practice: Should see empty/zero data')
  console.log('   • Test logged in with practice: Should see real data')
  
  console.log('\n4. 📡 Network Tab Testing:')
  console.log('   • Open Network tab in DevTools')
  console.log('   • Reload /analytics page')
  console.log('   • Check for API calls to /api/analytics/user/stats')
  console.log('   • If call succeeds: Real data possible')
  console.log('   • If call fails (401/404): Dummy data used')
}

function main() {
  console.log('🔍 ANALYTICS DATA FLOW ANALYSIS')
  console.log('This analyzes how analytics components determine real vs dummy data\n')
  
  // Analyze component files
  const components = analyzeAnalyticsComponents()
  
  console.log('📊 ANALYTICS COMPONENTS ANALYSIS:')
  console.log('=' .repeat(50))
  
  for (const comp of components) {
    console.log(`\n📈 ${comp.component}:`)
    console.log(`   File: ${comp.file}`)
    console.log(`   Uses Real API: ${comp.usesRealAPI ? '✅' : '❌'}`)
    console.log(`   Has Dummy Fallback: ${comp.usesDummyFallback ? '✅' : '❌'}`)
    console.log(`   Data Source: ${comp.dataSource}`)
    console.log(`   Fallback: ${comp.fallbackBehavior}`)
    
    if (comp.consoleLogs.length > 0) {
      console.log(`   Console Messages: ${comp.consoleLogs.join(', ')}`)
    }
  }
  
  // Analyze service files
  analyzeDataServiceFiles()
  
  // Generate testing instructions
  generateTestingInstructions(components)
  
  console.log('\n📋 SUMMARY:')
  console.log('=' .repeat(50))
  
  const realAPIComponents = components.filter(c => c.usesRealAPI).length
  const dummyFallbackComponents = components.filter(c => c.usesDummyFallback).length
  
  console.log(`\n📊 Components with Real API Integration: ${realAPIComponents}/${components.length}`)
  console.log(`📊 Components with Dummy Fallback: ${dummyFallbackComponents}/${components.length}`)
  
  if (realAPIComponents === components.length) {
    console.log('\n✅ All components have real API integration')
  }
  
  if (dummyFallbackComponents === components.length) {
    console.log('✅ All components have dummy data fallback')
  }
  
  console.log('\n🎯 KEY FINDING:')
  console.log('Based on the code analysis, analytics components use this flow:')
  console.log('1. Try to fetch real data via AnalyticsClient/API')
  console.log('2. If auth fails or no data: Fall back to dummy data')
  console.log('3. Console messages indicate which data source is used')
  
  console.log('\n✨ Analysis complete!')
}

main()