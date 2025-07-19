import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'

export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request, NextResponse.next())
    
    return NextResponse.json({
      hasSession: !!session,
      sessionKeys: session ? Object.keys(session) : [],
      user: session?.user || null,
      userKeys: session?.user ? Object.keys(session.user) : [],
      rawSession: session
    })
  } catch (error) {
    return NextResponse.json({
      error: 'Failed to get session',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}