/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  // FastAPI routes are registered with trailing slashes (/projects/).
  // Without this, Next 308-redirects them away and the proxy loops.
  skipTrailingSlashRedirect: true,
  images: {
    unoptimized: true,
  },
  async rewrites() {
    const apiUrl = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
    return [
      {
        source: '/api/:path*',
        destination: `${apiUrl}/api/:path*`,
      },
      {
        source: '/health',
        destination: `${apiUrl}/health`,
      },
    ];
  },
};

module.exports = nextConfig;
