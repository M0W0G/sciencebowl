import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { syncUserWithDatabase } from '@/lib/auth'

export async function POST(request: NextRequest) {
  try {
    // For Next.js 15 App Router, getSession() doesn't need parameters
    const session = await getSession()
    
    console.log('Raw session:', session)
    
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    console.log('Session user data:', session.user)

    // Check if we have the required data
    if (!session.user.sub || !session.user.email) {
      return NextResponse.json({ 
        error: 'Missing required user data',
        debug: { 
          sub: session.user.sub, 
          email: session.user.email,
          allUserData: session.user
        }
      }, { status: 400 })
    }

    const user = await syncUserWithDatabase({
      sub: session.user.sub,
      name: session.user.name || session.user.email,
      email: session.user.email,
      email_verified: session.user.email_verified || false
    })

    return NextResponse.json({ user })
  } catch (error) {
    console.error('Error syncing user:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}