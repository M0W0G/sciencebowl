/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Suppress hydration warnings caused by browser extensions
    suppressHydrationWarning: true
  }
}

module.exports = nextConfig