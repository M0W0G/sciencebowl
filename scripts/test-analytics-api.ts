#!/usr/bin/env tsx
/**
 * Analytics API Test Script
 * 
 * This script tests the analytics API endpoint and determines which components
 * are using real data versus dummy/fallback data.
 * 
 * Usage: npx tsx scripts/test-analytics-api.ts
 */

import { NextRequest } from 'next/server'
import { GET } from '../src/app/api/analytics/user/stats/route'

interface TestResult {
  component: string
  dataSource: 'real' | 'dummy' | 'empty' | 'error'
  description: string
  hasData: boolean
  dataCount?: number
  notes?: string
}

async function testAnalyticsAPI(): Promise<TestResult[]> {
  const results: TestResult[] = []
  
  console.log('🔍 Testing Analytics API...\n')
  
  try {
    // Create a mock request for testing
    const mockRequest = {
      url: 'http://localhost:3000/api/analytics/user/stats?timeRange=30d&includeHeatmap=true&includeCategories=true&includeRecentSessions=true',
      headers: new Map(),
      method: 'GET'
    } as unknown as NextRequest

    // Test the API endpoint
    console.log('📡 Testing API endpoint: /api/analytics/user/stats')
    
    let apiResponse
    let isAuthenticated = false
    
    try {
      apiResponse = await GET(mockRequest)
      const responseData = await apiResponse.json()
      
      console.log(`   Status: ${apiResponse.status}`)
      console.log(`   Response keys: ${Object.keys(responseData).join(', ')}`)
      
      if (apiResponse.status === 401) {
        console.log('   ❌ Unauthorized - User not authenticated')
        isAuthenticated = false
      } else if (apiResponse.status === 200) {
        console.log('   ✅ API responded successfully')
        isAuthenticated = true
        
        // Analyze the response data
        console.log('\n📊 Analyzing API Response Data:')
        
        // Test Overview Stats
        const userAnalytics = responseData.userAnalytics
        if (userAnalytics) {
          const hasRealData = userAnalytics.totalQuestions > 0 || userAnalytics.totalSessions > 0
          results.push({
            component: 'Overview Stats',
            dataSource: hasRealData ? 'real' : 'empty',
            description: 'Total questions, accuracy, streak, time stats',
            hasData: hasRealData,
            dataCount: userAnalytics.totalSessions,
            notes: hasRealData ? 
              `${userAnalytics.totalQuestions} questions, ${userAnalytics.totalSessions} sessions` :
              'No practice data yet'
          })
          console.log(`   📈 Overview Stats: ${hasRealData ? 'REAL DATA' : 'EMPTY'} (${userAnalytics.totalSessions} sessions)`)
        } else {
          results.push({
            component: 'Overview Stats',
            dataSource: 'error',
            description: 'Total questions, accuracy, streak, time stats',
            hasData: false,
            notes: 'userAnalytics missing from response'
          })
          console.log(`   📈 Overview Stats: ERROR - Missing userAnalytics`)
        }
        
        // Test Category Performance
        const categoryAnalytics = responseData.categoryAnalytics || []
        const hasCategoryData = categoryAnalytics.length > 0
        results.push({
          component: 'Category Performance',
          dataSource: hasCategoryData ? 'real' : 'empty',
          description: 'Performance by subject category',
          hasData: hasCategoryData,
          dataCount: categoryAnalytics.length,
          notes: hasCategoryData ? 
            `${categoryAnalytics.length} categories with data` :
            'No category data available'
        })
        console.log(`   📊 Category Performance: ${hasCategoryData ? 'REAL DATA' : 'EMPTY'} (${categoryAnalytics.length} categories)`)
        
        // Test Recent Sessions
        const recentSessions = responseData.recentSessions || []
        const hasSessionData = recentSessions.length > 0
        results.push({
          component: 'Recent Activity',
          dataSource: hasSessionData ? 'real' : 'empty',
          description: 'Recent practice sessions',
          hasData: hasSessionData,
          dataCount: recentSessions.length,
          notes: hasSessionData ? 
            `${recentSessions.length} recent sessions` :
            'No recent sessions'
        })
        console.log(`   📅 Recent Activity: ${hasSessionData ? 'REAL DATA' : 'EMPTY'} (${recentSessions.length} sessions)`)
        
        // Test Heatmap Data
        const heatmapData = responseData.heatmapData || []
        const hasHeatmapData = heatmapData.length > 0
        results.push({
          component: 'Practice Heatmap',
          dataSource: hasHeatmapData ? 'real' : 'empty',
          description: 'Daily practice activity visualization',
          hasData: hasHeatmapData,
          dataCount: heatmapData.length,
          notes: hasHeatmapData ? 
            `${heatmapData.length} days with activity` :
            'No heatmap data'
        })
        console.log(`   🔥 Practice Heatmap: ${hasHeatmapData ? 'REAL DATA' : 'EMPTY'} (${heatmapData.length} days)`)
        
        // Test Accuracy Trend
        const accuracyTrend = responseData.accuracyTrend || []
        const hasTrendData = accuracyTrend.length > 0
        results.push({
          component: 'Time Spent Chart',
          dataSource: hasTrendData ? 'real' : 'empty',
          description: 'Time and efficiency trends',
          hasData: hasTrendData,
          dataCount: accuracyTrend.length,
          notes: hasTrendData ? 
            `${accuracyTrend.length} data points` :
            'No trend data'
        })
        console.log(`   ⏱️  Time Spent Chart: ${hasTrendData ? 'REAL DATA' : 'EMPTY'} (${accuracyTrend.length} points)`)
        
        // Test Streak Data
        const streakData = responseData.streakData
        if (streakData) {
          const hasStreakData = streakData.currentStreak > 0 || streakData.longestStreak > 0
          results.push({
            component: 'Streak Data',
            dataSource: hasStreakData ? 'real' : 'empty',
            description: 'Practice streak information',
            hasData: hasStreakData,
            notes: hasStreakData ? 
              `Current: ${streakData.currentStreak}, Longest: ${streakData.longestStreak}` :
              'No streak established'
          })
          console.log(`   🔥 Streak Data: ${hasStreakData ? 'REAL DATA' : 'EMPTY'} (Current: ${streakData.currentStreak})`)
        }
        
      } else {
        console.log(`   ❌ API error: ${responseData.error || 'Unknown error'}`)
      }
      
    } catch (error) {
      console.log(`   ❌ API call failed: ${error}`)
      isAuthenticated = false
    }
    
    // Test fallback behavior for each component
    console.log('\n🔄 Testing Fallback Behavior:')
    
    if (!isAuthenticated) {
      // When not authenticated, all components should fall back to dummy data
      const fallbackComponents = [
        'Overview Stats',
        'Category Performance', 
        'Practice Heatmap',
        'Time Spent Chart',
        'Recent Activity',
        'Strengths & Weaknesses'
      ]
      
      for (const component of fallbackComponents) {
        if (!results.some(r => r.component === component)) {
          results.push({
            component,
            dataSource: 'dummy',
            description: 'Fallback dummy data due to authentication failure',
            hasData: true,
            notes: 'Generated dummy data for demonstration'
          })
          console.log(`   ${component}: DUMMY DATA (fallback)`)
        }
      }
    }
    
  } catch (error) {
    console.error('❌ Error testing analytics API:', error)
  }
  
  return results
}

function displayResults(results: TestResult[]) {
  console.log('\n📋 ANALYTICS DATA SOURCE SUMMARY')
  console.log('='.repeat(50))
  
  const realDataComponents = results.filter(r => r.dataSource === 'real')
  const dummyDataComponents = results.filter(r => r.dataSource === 'dummy')
  const emptyDataComponents = results.filter(r => r.dataSource === 'empty')
  const errorComponents = results.filter(r => r.dataSource === 'error')
  
  console.log(`\n✅ REAL DATA (${realDataComponents.length} components):`)
  realDataComponents.forEach(result => {
    console.log(`   • ${result.component}: ${result.notes || result.description}`)
  })
  
  console.log(`\n📊 DUMMY DATA (${dummyDataComponents.length} components):`)
  dummyDataComponents.forEach(result => {
    console.log(`   • ${result.component}: ${result.notes || result.description}`)
  })
  
  console.log(`\n⚪ EMPTY DATA (${emptyDataComponents.length} components):`)
  emptyDataComponents.forEach(result => {
    console.log(`   • ${result.component}: ${result.notes || result.description}`)
  })
  
  if (errorComponents.length > 0) {
    console.log(`\n❌ ERRORS (${errorComponents.length} components):`)
    errorComponents.forEach(result => {
      console.log(`   • ${result.component}: ${result.notes || result.description}`)
    })
  }
  
  console.log('\n📝 RECOMMENDATIONS:')
  
  if (emptyDataComponents.length > 0) {
    console.log('   • Complete some practice sessions to see real analytics data')
  }
  
  if (dummyDataComponents.length > 0) {
    console.log('   • Log in to see your personal analytics instead of dummy data')
  }
  
  if (realDataComponents.length > 0) {
    console.log('   • ✅ Great! You have real analytics data being displayed')
  }
  
  console.log('\n🔍 TO TEST IN BROWSER:')
  console.log('   1. Open browser console on /analytics page')
  console.log('   2. Look for "Using dummy data" messages in console')
  console.log('   3. Check if stats show realistic vs. clearly generated data')
  console.log('   4. Compare data before/after authentication')
}

function generateClientSideTestScript() {
  const script = `
// Paste this into browser console on /analytics page to test data sources
(function testAnalyticsInBrowser() {
  console.log('🔍 Testing Analytics Data Sources in Browser...');
  
  // Check for dummy data console messages
  const originalConsoleLog = console.log;
  const dummyDataMessages = [];
  
  console.log = function(...args) {
    const message = args.join(' ');
    if (message.includes('Using dummy') || message.includes('dummy data')) {
      dummyDataMessages.push(message);
    }
    originalConsoleLog.apply(console, args);
  };
  
  // Wait for components to load and check messages
  setTimeout(() => {
    console.log = originalConsoleLog;
    
    console.log('\\n📋 BROWSER TEST RESULTS:');
    console.log('=' .repeat(40));
    
    if (dummyDataMessages.length > 0) {
      console.log('\\n📊 DUMMY DATA DETECTED:');
      dummyDataMessages.forEach(msg => console.log(\`   • \${msg}\`));
    } else {
      console.log('\\n✅ NO DUMMY DATA MESSAGES FOUND');
      console.log('   This likely means real data is being used');
    }
    
    // Check for realistic vs generated data patterns
    const overviewCards = document.querySelectorAll('[class*="text-2xl font-bold"]');
    const hasObviouslyFakeData = Array.from(overviewCards).some(card => {
      const text = card.textContent || '';
      return text.includes('1,') || text.includes('2,') || text.includes('3,'); // High numbers suggest dummy data
    });
    
    if (hasObviouslyFakeData) {
      console.log('\\n📊 SUSPICIOUS DATA PATTERNS:');
      console.log('   High numbers in stats suggest dummy data generation');
    }
    
    console.log('\\n🔍 MANUAL CHECKS:');
    console.log('   • Do the numbers look realistic for your usage?');
    console.log('   • Are there perfect round numbers everywhere?');
    console.log('   • Does recent activity match your actual sessions?');
    
  }, 3000);
})();
`
  
  return script
}

async function main() {
  console.log('🚀 Analytics API Testing Tool')
  console.log('This script tests which analytics components use real vs dummy data\n')
  
  const results = await testAnalyticsAPI()
  displayResults(results)
  
  console.log('\n🌐 BROWSER TESTING SCRIPT:')
  console.log('Copy and paste this into your browser console on the /analytics page:')
  console.log('─'.repeat(70))
  console.log(generateClientSideTestScript())
  console.log('─'.repeat(70))
  
  console.log('\n✨ Analysis complete!')
}

// Run the test
main().catch(console.error)