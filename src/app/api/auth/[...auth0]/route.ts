import { handleAuth } from '@auth0/nextjs-auth0'
import { NextRequest } from 'next/server'

// Create async wrappers to handle the params properly in Next.js 15
const authHandler = handleAuth()

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ auth0: string[] }> }
) {
  // Await the params as required by Next.js 15
  await context.params
  return authHandler(request, context as any)
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ auth0: string[] }> }
) {
  // Await the params as required by Next.js 15
  await context.params
  return authHandler(request, context as any)
}