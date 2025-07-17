'use client'

import { useUser } from '@auth0/nextjs-auth0/client'
import { Button } from '@/components/ui/button'

export default function DebugUserPage() {
  const { user, isLoading, error } = useUser()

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
        </div>
      </div>
    </div>
  )
}