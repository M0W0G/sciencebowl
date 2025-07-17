import { withMiddlewareAuthRequired } from '@auth0/nextjs-auth0/edge'

// Keep middleware disabled for now until auth is stable
// export default withMiddlewareAuthRequired()

export const config = {
  matcher: [
    '/dashboard/:path*',
    // '/practice/:path*',  // Keep disabled
    '/analytics/:path*',
    '/teams/:path*',
    '/api/protected/:path*'
  ]
}