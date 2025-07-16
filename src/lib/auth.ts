import { prisma } from '@/lib/prisma'
import { User } from '@prisma/client'

export interface Auth0User {
  sub: string
  name: string
  email: string
  email_verified: boolean
}

export async function syncUserWithDatabase(auth0User: Auth0User): Promise<User> {
  console.log('🔍 Syncing user with data:', auth0User)
  
  // Validate required data
  if (!auth0User.sub || !auth0User.email) {
    throw new Error(`Missing required user data: sub=${auth0User.sub}, email=${auth0User.email}`)
  }
  
  // Try to find existing user by Auth0 sub
  let user = await prisma.user.findUnique({
    where: { auth0Sub: auth0User.sub }
  })

  if (!user) {
    // Create new user
    user = await prisma.user.create({
      data: {
        auth0Sub: auth0User.sub,
        email: auth0User.email,
        name: auth0User.name || auth0User.email,
        emailVerified: auth0User.email_verified || false,
      }
    })
  } else {
    // Update existing user with latest info
    user = await prisma.user.update({
      where: { id: user.id },
      data: {
        name: auth0User.name || user.name,
        email: auth0User.email,
        emailVerified: auth0User.email_verified || user.emailVerified,
      }
    })
  }

  return user
}

export async function getUserFromDatabase(auth0Sub: string): Promise<User | null> {
  return await prisma.user.findUnique({
    where: { auth0Sub }
  })
}