import { useEffect, useState } from 'react'
import { useUser } from '@auth0/nextjs-auth0/client'

export function useUserSync() {
  const { user, isLoading } = useUser()
  const [isSynced, setIsSynced] = useState(false)
  const [isError, setIsError] = useState(false)

  useEffect(() => {
    // Only sync if user is logged in and not already synced
    if (user && !isLoading && !isSynced && user.sub && user.email) {
      console.log('🔄 Starting user sync for:', user.email || user.name || 'unknown user')
      console.log('👤 Full user object from Auth0:', JSON.stringify(user, null, 2))
      
      fetch('/api/user/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      })
      .then(response => {
        if (!response.ok) {
          return response.json().then(data => Promise.reject(data))
        }
        return response.json()
      })
      .then(data => {
        if (data.error) {
          console.error('❌ User sync failed:', data.error)
          if (data.debug) {
            console.error('🐛 Debug info:', data.debug)
          }
          setIsError(true)
        } else {
          console.log('✅ User synced successfully:', data.user.email)
          setIsSynced(true)
        }
      })
      .catch(error => {
        console.error('❌ User sync network error:', error)
        setIsError(true)
      })
    }
  }, [user, isLoading, isSynced])

  return { isSynced, isError }
}