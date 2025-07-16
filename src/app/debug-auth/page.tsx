'use client'

import { useUser } from '@auth0/nextjs-auth0/client'
import { Button } from '@/components/ui/button'
import { useState } from 'react'

export default function DebugAuthPage() {
  const { user, error, isLoading } = useUser()
  const [meData, setMeData] = useState<any>(null)

  const checkMe = async () => {
    try {
      const response = await fetch('/api/auth/me')
      const data = await response.json()
      setMeData(data)
    } catch (err) {
      setMeData({ error: 'Failed to fetch' })
    }
  }

  return (
    <div className="p-8 max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Debug Auth0 Session</h1>
      
      <div className="mb-6">
        <h2 className="text-lg font-semibold mb-2">useUser() Hook:</h2>
        <p><strong>Loading:</strong> {isLoading.toString()}</p>
        <p><strong>Error:</strong> {error ? error.message : 'None'}</p>
        <p><strong>User:</strong></p>
        <pre className="bg-gray-100 p-4 rounded text-sm overflow-auto">
          {JSON.stringify(user, null, 2)}
        </pre>
      </div>
      
      <Button onClick={checkMe} className="mb-4">
        Check /api/auth/me
      </Button>
      
      {meData && (
        <div className="mb-6">
          <h2 className="text-lg font-semibold mb-2">/api/auth/me Result:</h2>
          <pre className="bg-gray-100 p-4 rounded text-sm overflow-auto">
            {JSON.stringify(meData, null, 2)}
          </pre>
        </div>
      )}
      
      <div className="space-y-2">
        <p><strong>Auth0 URLs:</strong></p>
        <a href="/api/auth/login" className="block text-blue-600 hover:underline">
          /api/auth/login
        </a>
        <a href="/api/auth/logout" className="block text-blue-600 hover:underline">
          /api/auth/logout
        </a>
        <a href="/api/auth/me" className="block text-blue-600 hover:underline">
          /api/auth/me
        </a>
      </div>
    </div>
  )
}