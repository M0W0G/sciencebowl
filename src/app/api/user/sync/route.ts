import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { syncUserWithDatabase } from '@/lib/auth'

export async function POST(request: NextRequest) {
  try {
    // For Next.js 15 App Router, getSession() doesn't need parameters
    const session = await getSession(request, NextResponse.next())
    
    console.log('🔍 Raw session:', JSON.stringify(session, null, 2))
    
    if (!session?.user) {
      console.log('❌ No session or user found')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    console.log('👤 Session user data:', JSON.stringify(session.user, null, 2))

    // Get user data with fallbacks and proper field mapping
    const userData = {
      sub: session.user.sub,
      email: session.user.email,
      name: session.user.name || session.user.nickname || session.user.email?.split('@')[0] || 'User',
      email_verified: session.user.email_verified || session.user.emailVerified || false
    }

    console.log('🔧 Processed user data:', JSON.stringify(userData, null, 2))

    // Check if we have the required data
    if (!userData.sub || !userData.email) {
      console.log('❌ Missing required user data:', {
        sub: userData.sub,
        email: userData.email,
        originalUser: session.user
      })
      return NextResponse.json({ 
        error: 'Missing required user data',
        debug: { 
          sub: userData.sub, 
          email: userData.email,
          originalUserKeys: Object.keys(session.user),
          allUserData: session.user
        }
      }, { status: 400 })
    }

    console.log('✅ Syncing user with database...')
    const user = await syncUserWithDatabase(userData)
    console.log('✅ User synced successfully:', user.email)

    return NextResponse.json({ user })
  } catch (error) {
    console.error('❌ Error syncing user:', error)
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}