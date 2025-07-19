// Test the time update API directly
async function testTimeUpdateAPI() {
  const sessionId = 'cmd9afxf70003y1zo6no23ngw'
  const testTimeSpent = 12000000 // 12 million milliseconds = 200 minutes
  
  console.log('🧪 Testing time update API...')
  console.log(`Session ID: ${sessionId}`)
  console.log(`Time to update: ${testTimeSpent}ms (${Math.floor(testTimeSpent / 1000 / 60)} minutes)`)
  
  try {
    const response = await fetch('http://localhost:3000/api/practice/session/update-time', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': 'appSession=your_session_cookie_here' // This won't work without real auth
      },
      body: JSON.stringify({
        sessionId: sessionId,
        currentTimeSpent: testTimeSpent
      })
    })
    
    if (response.ok) {
      const result = await response.json()
      console.log('✅ API call successful:', result)
    } else {
      const error = await response.json()
      console.log('❌ API call failed:', error)
      console.log('Status:', response.status)
    }
    
  } catch (error) {
    console.log('❌ Network error:', error)
  }
}

// Note: This won't work from Node.js without proper authentication
// But it shows the API call structure
console.log('This test requires running in browser with proper authentication')
console.log('API endpoint: POST /api/practice/session/update-time')
console.log('Body: { sessionId: string, currentTimeSpent: number }')