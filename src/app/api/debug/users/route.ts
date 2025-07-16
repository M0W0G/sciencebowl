import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET() {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        auth0Sub: true,
        email: true,
        name: true,
        createdAt: true,
        role: true
      }
    })

    return NextResponse.json({ 
      count: users.length,
      users: users 
    })
  } catch (error) {
    console.error('Error fetching users:', error)
    return NextResponse.json({ error: 'Database error' }, { status: 500 })
  }
}