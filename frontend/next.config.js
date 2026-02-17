/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://localhost:3001/api/:path*'
      },
      {
        source: '/generated-sites/:path*',
        destination: 'http://localhost:3001/generated-sites/:path*'
      }
    ];
  }
};

module.exports = nextConfig;
