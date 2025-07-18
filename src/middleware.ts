import { withMiddlewareAuthRequired } from '@auth0/nextjs-auth0/edge'

// Keep middleware disabled for now until auth is stable
// export default withMiddlewareAuthRequired()

// Temporary middleware that allows access to all routes
export default function middleware() {
  // Allow all requests to pass through for now
  return
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    // '/practice/:path*',  // Keep disabled
    '/analytics/:path*',
    '/teams/:path*',
    '/api/protected/:path*'
  ]
}