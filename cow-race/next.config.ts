import type { NextConfig } from 'next';

const isStaticExport = process.env.NEXT_OUTPUT === 'export';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  ...(isStaticExport
    ? {
        output: 'export' as const,
        trailingSlash: true,
      }
    : {
        async rewrites() {
          // Static room shell reads the room id from the browser URL. This
          // rewrite keeps /room/<id> working in dev / Node without a dynamic route.
          return [{ source: '/room/:roomId', destination: '/room' }];
        },
      }),
};

export default nextConfig;
