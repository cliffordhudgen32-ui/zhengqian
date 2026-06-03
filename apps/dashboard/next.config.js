/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@autocash/ui'],
  experimental: {
    serverActions: true,
  },
};

module.exports = nextConfig;
