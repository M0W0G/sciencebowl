import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { getUserFromDatabase } from '@/lib/auth'

export async function GET(request: NextRequest) {
  try {
    // For Next.js 15 App Router, getSession() doesn't need parameters
    const session = await getSession(request, NextResponse.next())
    
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const user = await getUserFromDatabase(session.user.sub)

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    return NextResponse.json({ user })
  } catch (error) {
    console.error('Error fetching user profile:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}