// next.config.ts
import type { NextConfig } from "next";

const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https:",
      // Spotify needs these:
      "connect-src 'self' https://api.spotify.com https://open.spotify.com https://open.spotifycdn.com",
      "frame-src https://open.spotify.com",
      "media-src 'self' https:",
      "font-src 'self' https: data:",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/storage/:path*',
        destination: 'http://nginx:80/storage/:path*',
      },
    ];
  },
  // Exclude Laravel backend from Next.js build
  turbopack: {
    rules: {
      '*.php': {
        loaders: ['ignore-loader'],
      },
    },
  },
  // Ignore Laravel backend directory
  webpack: (config) => {
    config.watchOptions = {
      ...config.watchOptions,
      ignored: ['**/app/backend/**'],
    };
    return config;
  },
};

export default nextConfig;
