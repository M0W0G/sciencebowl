'use client'

import { useUser } from '@auth0/nextjs-auth0/client'
import { Button } from '@/components/ui/button'
import { useState } from 'react'
import { Trash2, AlertTriangle, CheckCircle, Loader2, BarChart3 } from 'lucide-react'

export default function DebugUserPage() {
  const { user, isLoading, error } = useUser()
  const [clearingStats, setClearingStats] = useState(false)
  const [clearStatsResult, setClearStatsResult] = useState<{ success: boolean; message: string } | null>(null)
  const [showConfirmation, setShowConfirmation] = useState(false)
  const [sessionStatus, setSessionStatus] = useState<any>(null)
  const [loadingStatus, setLoadingStatus] = useState(false)

  const handleClearAllStats = async () => {
    if (!user) return
    
    setClearingStats(true)
    setClearStatsResult(null)
    
    try {
      const response = await fetch('/api/user/clear-stats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      })
      
      const data = await response.json()
      
      if (response.ok) {
        setClearStatsResult({ success: true, message: data.message || 'All stats cleared successfully' })
      } else {
        setClearStatsResult({ success: false, message: data.message || 'Failed to clear stats' })
      }
    } catch (error) {
      setClearStatsResult({ success: false, message: 'Network error occurred' })
    } finally {
      setClearingStats(false)
      setShowConfirmation(false)
      
      // Clear result after 5 seconds
      setTimeout(() => setClearStatsResult(null), 5000)
    }
  }

  const handleCheckSessionStatus = async () => {
    setLoadingStatus(true)
    setSessionStatus(null)
    
    try {
      const response = await fetch('/api/debug/session-status')
      
      if (response.ok) {
        const data = await response.json()
        setSessionStatus(data)
      } else {
        const errorData = await response.json()
        setSessionStatus({ error: true, message: errorData.message })
      }
    } catch (error) {
      setSessionStatus({ error: true, message: 'Network error occurred' })
    } finally {
      setLoadingStatus(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">Auth0 Debug Information</h1>
        
        <div className="space-y-6">
          {/* Loading State */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold mb-4">Loading State</h2>
            <p className="text-sm text-gray-600">
              isLoading: <span className="font-mono bg-gray-100 px-2 py-1 rounded">{String(isLoading)}</span>
            </p>
          </div>

          {/* Error State */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold mb-4">Error State</h2>
            {error ? (
              <pre className="text-sm bg-red-50 p-4 rounded border text-red-700">
                {JSON.stringify(error, null, 2)}
              </pre>
            ) : (
              <p className="text-sm text-gray-600">No errors</p>
            )}
          </div>

          {/* User Object */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold mb-4">User Object</h2>
            {user ? (
              <div className="space-y-4">
                <div>
                  <h3 className="font-medium text-gray-900 mb-2">Raw User Object:</h3>
                  <pre className="text-sm bg-gray-50 p-4 rounded border overflow-auto">
                    {JSON.stringify(user, null, 2)}
                  </pre>
                </div>
                
                <div>
                  <h3 className="font-medium text-gray-900 mb-2">User Properties:</h3>
                  <ul className="text-sm space-y-1">
                    <li>sub: <span className="font-mono bg-gray-100 px-2 py-1 rounded">{user.sub || 'undefined'}</span></li>
                    <li>email: <span className="font-mono bg-gray-100 px-2 py-1 rounded">{user.email || 'undefined'}</span></li>
                    <li>name: <span className="font-mono bg-gray-100 px-2 py-1 rounded">{user.name || 'undefined'}</span></li>
                    <li>nickname: <span className="font-mono bg-gray-100 px-2 py-1 rounded">{user.nickname || 'undefined'}</span></li>
                    <li>picture: <span className="font-mono bg-gray-100 px-2 py-1 rounded">{user.picture || 'undefined'}</span></li>
                    <li>email_verified: <span className="font-mono bg-gray-100 px-2 py-1 rounded">{String(user.email_verified)}</span></li>
                  </ul>
                </div>

                <div>
                  <h3 className="font-medium text-gray-900 mb-2">All Keys:</h3>
                  <p className="text-sm font-mono bg-gray-100 px-2 py-1 rounded">
                    {Object.keys(user).join(', ') || 'No keys found'}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-600">No user object found</p>
            )}
          </div>

          {/* Authentication Actions */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold mb-4">Authentication Actions</h2>
            <div className="space-x-4">
              {user ? (
                <Button variant="outline">
                  <a href="/api/auth/logout">Sign Out</a>
                </Button>
              ) : (
                <Button>
                  <a href="/api/auth/login">Sign In</a>
                </Button>
              )}
              
              <Button variant="outline">
                <a href="/api/auth/me" target="_blank">View Auth0 Session</a>
              </Button>
              
              <Button variant="outline" onClick={() => window.location.reload()}>
                Refresh Page
              </Button>
            </div>
          </div>

          {/* Manual Sync Test */}
          {user && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold mb-4">Manual Sync Test</h2>
              <Button 
                variant="outline"
                onClick={async () => {
                  try {
                    const response = await fetch('/api/user/sync', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' }
                    })
                    const data = await response.json()
                    alert(JSON.stringify(data, null, 2))
                  } catch (error) {
                    alert('Error: ' + error)
                  }
                }}
              >
                Test User Sync
              </Button>
            </div>
          )}

          {/* Clear All Stats */}
          {user && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-red-500" />
                Clear All Analytics Data
              </h2>
              
              <div className="space-y-4">
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <AlertTriangle className="w-5 h-5 text-yellow-600" />
                    <span className="font-medium text-yellow-800">Warning</span>
                  </div>
                  <p className="text-sm text-yellow-700">
                    This will permanently delete all practice session data, analytics, and statistics for your account. This action cannot be undone.
                  </p>
                  <ul className="text-sm text-yellow-700 mt-2 ml-4 list-disc">
                    <li>All practice sessions</li>
                    <li>Answer attempts and response times</li>
                    <li>User analytics (streaks, accuracy, etc.)</li>
                    <li>Category performance data</li>
                    <li>All dashboard statistics</li>
                  </ul>
                </div>

                {clearStatsResult && (
                  <div className={`rounded-lg p-4 flex items-center gap-2 ${
                    clearStatsResult.success 
                      ? 'bg-green-50 border border-green-200 text-green-800' 
                      : 'bg-red-50 border border-red-200 text-red-800'
                  }`}>
                    {clearStatsResult.success ? (
                      <CheckCircle className="w-5 h-5" />
                    ) : (
                      <AlertTriangle className="w-5 h-5" />
                    )}
                    <span className="font-medium">{clearStatsResult.message}</span>
                  </div>
                )}

                <div className="flex gap-3">
                  {!showConfirmation ? (
                    <Button 
                      variant="destructive"
                      onClick={() => setShowConfirmation(true)}
                      disabled={clearingStats}
                      className="flex items-center gap-2"
                    >
                      <Trash2 className="w-4 h-4" />
                      Clear All Stats
                    </Button>
                  ) : (
                    <>
                      <Button 
                        variant="destructive"
                        onClick={handleClearAllStats}
                        disabled={clearingStats}
                        className="flex items-center gap-2"
                      >
                        {clearingStats ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Clearing...
                          </>
                        ) : (
                          <>
                            <Trash2 className="w-4 h-4" />
                            Confirm Delete All
                          </>
                        )}
                      </Button>
                      <Button 
                        variant="outline"
                        onClick={() => setShowConfirmation(false)}
                        disabled={clearingStats}
                      >
                        Cancel
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Session Status Debug */}
          {user && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-blue-500" />
                Session Status Debug
              </h2>
              
              <div className="space-y-4">
                <div className="flex gap-3">
                  <Button 
                    onClick={handleCheckSessionStatus}
                    disabled={loadingStatus}
                    variant="outline"
                    className="flex items-center gap-2"
                  >
                    {loadingStatus ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Loading...
                      </>
                    ) : (
                      <>
                        <BarChart3 className="w-4 h-4" />
                        Check Session Status
                      </>
                    )}
                  </Button>
                </div>

                {sessionStatus && (
                  <div className="bg-gray-50 p-4 rounded-lg">
                    {sessionStatus.error ? (
                      <div className="text-red-600">
                        <strong>Error:</strong> {sessionStatus.message}
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div>
                          <strong>User:</strong> {sessionStatus.user.email} (ID: {sessionStatus.user.id})
                        </div>
                        <div>
                          <strong>Current Time:</strong> {new Date(sessionStatus.currentTime).toLocaleString()}
                        </div>
                        <div>
                          <strong>Sessions ({sessionStatus.sessions.length}):</strong>
                          <div className="mt-2 space-y-2">
                            {sessionStatus.sessions.map((session: any, index: number) => (
                              <div key={session.id} className="bg-white p-3 rounded border text-sm">
                                <div className="grid grid-cols-2 gap-2">
                                  <div><strong>Status:</strong> <span className={`px-2 py-1 rounded text-xs ${
                                    session.status === 'ACTIVE' ? 'bg-green-100 text-green-800' :
                                    session.status === 'COMPLETED' ? 'bg-blue-100 text-blue-800' :
                                    'bg-gray-100 text-gray-800'
                                  }`}>{session.status}</span></div>
                                  <div><strong>Category:</strong> {session.category}</div>
                                  <div><strong>Questions:</strong> {session.questionsCount}</div>
                                  <div><strong>Attempts:</strong> {session.attemptsCount}</div>
                                  <div><strong>Time (DB):</strong> {session.timeSpentDb}s</div>
                                  <div><strong>Actual Elapsed:</strong> {session.actualElapsed}s ({session.elapsedMinutes}m)</div>
                                  <div><strong>Discrepancy:</strong> <span className={session.discrepancy > 60 ? 'text-red-600 font-semibold' : 'text-green-600'}>
                                    {session.discrepancy}s
                                  </span></div>
                                  <div><strong>Started:</strong> {new Date(session.startedAt).toLocaleTimeString()}</div>
                                </div>
                                {session.status === 'ACTIVE' && session.discrepancy > 60 && (
                                  <div className="mt-2 text-red-600 text-xs">
                                    ⚠️ Time tracking issue detected!
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}