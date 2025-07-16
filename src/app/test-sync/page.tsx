'use client'

import { useUser } from '@auth0/nextjs-auth0/client'
import { Button } from '@/components/ui/button'
import { useState } from 'react'

export default function TestSyncPage() {
  const { user, isLoading } = useUser()
  const [syncResult, setSyncResult] = useState<any>(null)
  const [isSync, setIsSync] = useState(false)

  const handleManualSync = async () => {
    if (!user) return
    
    setIsSync(true)
    try {
      const response = await fetch('/api/user/manual-sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sub: user.sub,
          name: user.name,
          email: user.email,
          email_verified: user.email_verified
        })
      })
      
      const result = await response.json()
      setSyncResult(result)
      console.log('Sync result:', result)
    } catch (error) {
      console.error('Sync error:', error)
      setSyncResult({ error: 'Failed to sync' })
    } finally {
      setIsSync(false)
    }
  }

  if (isLoading) return <div>Loading...</div>
  
  if (!user) return <div>Please log in first</div>

  return (
    <div className="p-8 max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Test User Sync</h1>
      
      <div className="mb-6">
        <h2 className="text-lg font-semibold mb-2">Auth0 User Data:</h2>
        <pre className="bg-gray-100 p-4 rounded text-sm overflow-auto">
          {JSON.stringify(user, null, 2)}
        </pre>
      </div>
      
      <Button 
        onClick={handleManualSync}
        disabled={isSync}
        className="mb-4"
      >
        {isSync ? 'Syncing...' : 'Sync User to Database'}
      </Button>
      
      {syncResult && (
        <div className="mb-6">
          <h2 className="text-lg font-semibold mb-2">Sync Result:</h2>
          <pre className="bg-gray-100 p-4 rounded text-sm overflow-auto">
            {JSON.stringify(syncResult, null, 2)}
          </pre>
        </div>
      )}
    </div>
  )
}