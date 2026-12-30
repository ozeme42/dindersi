import type { NextConfig } from 'next';
import fs from 'fs';

// Defense-in-depth: Ensure cwd matches canonical realpath if launched across Windows drive junctions
try {
  const realCwd = fs.realpathSync(process.cwd());
  if (process.cwd() !== realCwd) {
    process.chdir(realCwd);
    process.env.PWD = realCwd;
  }
} catch {}

const nextConfig: NextConfig = {
  turbopack: {
    resolveAlias: {
      canvas: './src/lib/empty-canvas.ts',
    },
  },
  serverExternalPackages: ['pdfjs-dist'],
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      canvas: false,
    };
    return config;
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'firebasestorage.googleapis.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'drive.google.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
  allowedDevOrigins: [
    "6000-firebase-degerleroyunu-1767537398519.cluster-6frnii43o5blcu522sivebzpii.cloudworkstations.dev",
    "9000-firebase-degerleroyunu-1767537398519.cluster-6frnii43o5blcu522sivebzpii.cloudworkstations.dev",
    "https://6000-firebase-degerleroyunu-1767537398519.cluster-6frnii43o5blcu522sivebzpii.cloudworkstations.dev",
    "https://9000-firebase-degerleroyunu-1767537398519.cluster-6frnii43o5blcu522sivebzpii.cloudworkstations.dev"
  ],
  async redirects() {
    const storageBucket = (process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'tamuyum.firebasestorage.app').trim();
    const storageBase = `https://storage.googleapis.com/${storageBucket}`;
    return [
      {
        source: '/student/soru-bankasi/coz',
        destination: '/student/soru-bankasi',
        permanent: false,
      },
      {
        source: '/uploads/pdfs/:path*',
        destination: `${storageBase}/uploads/pdfs/:path*`,
        permanent: false,
      },
      {
        source: '/dindersiatolyesi.apk',
        destination: `${storageBase}/downloads/dindersiatolyesi.apk`,
        permanent: false,
      },
    ];
  },
  async headers() {
    return [
      {
        // version.json is read server-side, but never let a browser cache it if opened directly.
        source: '/curriculum/version.json',
        headers: [
          { key: 'Cache-Control', value: 'no-store, max-age=0, must-revalidate' },
        ],
      },
      {
        // Every app fetch appends ?v=<version>; versioned URLs are immutable and CDN-friendly.
        source: '/curriculum/:path((?!version\\.json$).*)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        // Oyun motoru HTML'leri büyük dosyalardır: tekrar açılışlarda tarayıcı önbelleğinden
        // anında yüklensin, arka planda tazelensin.
        source: '/games/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=3600, stale-while-revalidate=604800' },
        ],
      },
      {
        source: '/logo.png',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' },
        ],
      },
      {
        source: '/uploads/lesson-images/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=2592000, stale-while-revalidate=31536000' },
        ],
      },
    ];
  }
};

export default nextConfig;