import type { NextConfig } from 'next';

const isStaticExport = process.env.NEXT_OUTPUT === 'export';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  ...(isStaticExport ? { output: 'export' as const, trailingSlash: true } : {}),
};

export default nextConfig;
