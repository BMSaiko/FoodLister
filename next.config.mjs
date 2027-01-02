import bundleAnalyzer from '@next/bundle-analyzer';

const withBundleAnalyzer = bundleAnalyzer({ enabled: process.env.ANALYZE === 'true' });

const isProduction = process.env.NODE_ENV === 'production';
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseOrigins = supabaseUrl
  ? [new URL(supabaseUrl).origin, new URL(supabaseUrl).origin.replace(/^http/, 'ws')]
  : [];

const cspPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProduction ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  [
    "connect-src 'self' https://kgzeoyubgchhvfmtyqsk.supabase.co wss://kgzeoyubgchhvfmtyqsk.supabase.co",
    'https://nominatim.openstreetmap.org',
    ...supabaseOrigins,
  ].join(' '),
  "media-src 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

const nextConfig = {
  outputFileTracingRoot: process.cwd(),
  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'source.unsplash.com' },
      { protocol: 'https', hostname: 'i.imgur.com' },
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: 'images.pexels.com' },
      { protocol: 'https', hostname: 'picsum.photos' },
      { protocol: 'https', hostname: 'upload.wikimedia.org' },
      { protocol: 'https', hostname: 'cdn.discordapp.com' },
      { protocol: 'https', hostname: 'lh5.googleusercontent.com' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
      { protocol: 'https', hostname: 'imgur.com' },
      { protocol: 'https', hostname: 'kgzeoyubgchhvfmtyqsk.supabase.co' },
      { protocol: 'https', hostname: 'tile.openstreetmap.org' },
    ],
  },
  reactStrictMode: true,
  poweredByHeader: false,
  htmlLimitedBots: /.*/,
  // ponytail: next lint (deprecado, removido no Next 16) crasha no bootstrap com flat config
  // eslint 9 + eslint-config-next@16 -> "Cannot convert undefined or null to object" (nao-fatal).
  // Lint corre como gate proprio: node node_modules/eslint/bin/eslint.js . (exit 0).
  eslint: {
    ignoreDuringBuilds: true,
  },
  experimental: {
    optimizePackageImports: ['@supabase/supabase-js', 'recharts', 'motion', 'react-toastify'],
  },

  async redirects() {
    return process.env.NODE_ENV === 'production'
      ? [{ source: '/auth/debug', destination: '/', permanent: false }]
      : [];
  },

  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: isProduction ? 'Content-Security-Policy' : 'Content-Security-Policy-Report-Only',
            value: cspPolicy,
          },
        ],
      },
    ];
  },
};

export default withBundleAnalyzer(nextConfig);
