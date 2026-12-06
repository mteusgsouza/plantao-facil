import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // A integração Vercel ↔ Supabase cria `SUPABASE_URL` (sem prefixo público). A URL do projeto é pública por natureza:
  // expõe para o navegador como `NEXT_PUBLIC_SUPABASE_URL` quando ela não vier definida.
  env: {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '',
  },
  // O service worker (push) nunca pode ficar em cache, senão uma versão nova demora a valer (guia de PWA do Next).
  async headers() {
    return [
      {
        source: '/sw.js',
        headers: [
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
