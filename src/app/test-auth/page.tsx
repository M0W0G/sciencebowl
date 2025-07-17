'use client'

import { useUser } from '@auth0/nextjs-auth0/client'

export default function TestAuthPage() {
  const { user, error, isLoading } = useUser()

  if (isLoading) return <div>Loading...</div>

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Auth0 Test Page</h1>
      
      <div className="space-y-4">
        <div>
          <strong>Is Loading:</strong> {String(isLoading)}
        </div>
        
        <div>
          <strong>Error:</strong> {error ? JSON.stringify(error) : 'None'}
        </div>
        
        <div>
          <strong>User Exists:</strong> {user ? 'Yes' : 'No'}
        </div>
        
        <div>
          <strong>User Type:</strong> {typeof user}
        </div>
        
        <div>
          <strong>User:</strong>
          <pre className="bg-gray-100 p-4 mt-2">
            {JSON.stringify(user, null, 2)}
          </pre>
        </div>
        
        <div className="space-x-4 mt-6">
          {user ? (
            <a href="/api/auth/logout" className="bg-red-500 text-white px-4 py-2 rounded">
              Logout
            </a>
          ) : (
            <a href="/api/auth/login" className="bg-blue-500 text-white px-4 py-2 rounded">
              Login
            </a>
          )}
          
          <a href="/api/auth/me" target="_blank" className="bg-green-500 text-white px-4 py-2 rounded">
            Check Session API
          </a>
        </div>
      </div>
    </div>
  )
}