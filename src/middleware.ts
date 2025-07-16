import { withMiddlewareAuthRequired } from '@auth0/nextjs-auth0/edge'

export default withMiddlewareAuthRequired()

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/practice/:path*',
    '/analytics/:path*',
    '/teams/:path*',
    '/api/protected/:path*'
  ]
}