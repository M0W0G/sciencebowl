import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies()
    const allCookies = Object.fromEntries(
      cookieStore.getAll().map(cookie => [cookie.name, cookie.value])
    )
    
    // Look for Auth0 specific cookies
    const auth0Cookies = Object.keys(allCookies).filter(name => 
      name.includes('auth0') || name.includes('appSession')
    )

    return NextResponse.json({
      hasCookies: Object.keys(allCookies).length > 0,
      totalCookies: Object.keys(allCookies).length,
      auth0Cookies: auth0Cookies,
      auth0CookieValues: auth0Cookies.reduce((acc, name) => {
        acc[name] = allCookies[name]?.substring(0, 50) + '...' // Show first 50 chars
        return acc
      }, {} as Record<string, string>),
      allCookieNames: Object.keys(allCookies)
    })
  } catch (error) {
    return NextResponse.json({
      error: 'Failed to read cookies',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}