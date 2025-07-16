import { NextRequest, NextResponse } from 'next/server'
import { syncUserWithDatabase } from '@/lib/auth'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    
    console.log('Manual sync request:', body)
    
    if (!body.sub || !body.email) {
      return NextResponse.json({ 
        error: 'Missing required user data',
        debug: body
      }, { status: 400 })
    }

    const user = await syncUserWithDatabase({
      sub: body.sub,
      name: body.name || body.email,
      email: body.email,
      email_verified: body.email_verified || false
    })

    return NextResponse.json({ user })
  } catch (error) {
    console.error('Error syncing user:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}