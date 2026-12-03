/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: { ignoreDuringBuilds: true },
  // Produces .next/standalone for a small, self-contained container image.
  output: 'standalone'
};

module.exports = nextConfig;
