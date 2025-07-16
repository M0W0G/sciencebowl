import { handleAuth, handleCallback } from '@auth0/nextjs-auth0'
import { syncUserWithDatabase } from '@/lib/auth'

export const GET = handleAuth({
  callback: handleCallback({
    afterCallback: async (req, res, session) => {
      console.log('🔄 After callback triggered')
      
      // Automatically sync user to database after login
      if (session?.user) {
        try {
          console.log('🔄 Syncing user after callback:', session.user.email)
          
          await syncUserWithDatabase({
            sub: session.user.sub,
            name: session.user.name || session.user.email,
            email: session.user.email,
            email_verified: session.user.email_verified || false
          })
          console.log('✅ User synced to database:', session.user.email)
        } catch (error) {
          console.error('❌ Failed to sync user to database:', error)
        }
      }
      return session
    }
  })
})