import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'

export async function GET(request: NextRequest) {
  try {
    console.log('🔍 Getting session...')
    const session = await getSession(request, NextResponse.next())
    console.log('📋 Session result:', session)

    if (!session) {
      return NextResponse.json({
        authenticated: false,
        message: 'No session found'
      })
    }

    return NextResponse.json({
      authenticated: true,
      hasUser: !!session.user,
      sessionKeys: Object.keys(session),
      userKeys: session.user ? Object.keys(session.user) : [],
      userData: session.user || null,
      fullSession: session
    })
  } catch (error) {
    console.error('❌ Session error:', error)
    return NextResponse.json({
      authenticated: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      message: 'Failed to get session'
    }, { status: 500 })
  }
}