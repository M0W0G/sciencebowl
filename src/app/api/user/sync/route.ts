import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { syncUserWithDatabase } from '@/lib/auth'

export async function POST(request: NextRequest) {
  try {
    // For Next.js 15 App Router, getSession() doesn't need parameters
    const session = await getSession(request, NextResponse.next())
    
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get user data with fallbacks and proper field mapping
    const userData = {
      sub: session.user.sub,
      email: session.user.email,
      name: session.user.name || session.user.nickname || session.user.email?.split('@')[0] || 'User',
      email_verified: session.user.email_verified || session.user.emailVerified || false
    }

    // Check if we have the required data
    if (!userData.sub || !userData.email) {
      return NextResponse.json({ 
        error: 'Missing required user data',
        message: 'Authentication data is incomplete'
      }, { status: 400 })
    }

    const user = await syncUserWithDatabase(userData)

    return NextResponse.json({ user })
  } catch (error) {
    console.error('Error syncing user:', error instanceof Error ? error.message : 'Unknown error')
    return NextResponse.json({ 
      error: 'Internal server error',
      message: 'Failed to sync user data'
    }, { status: 500 })
  }
}