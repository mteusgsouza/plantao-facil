import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // A integração Vercel ↔ Supabase cria `SUPABASE_URL` (sem prefixo público). A URL do projeto é pública por natureza:
  // expõe para o navegador como `NEXT_PUBLIC_SUPABASE_URL` quando ela não vier definida.
  env: {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '',
  },
  // O service worker e seus arquivos (política de cache e página offline, A-05) nunca ficam em cache HTTP, senão uma versão
  // nova demora a valer (guia de PWA do Next).
  async headers() {
    const noCache = [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }];
    return [
      { source: '/cache-policy.js', headers: noCache },
      { source: '/offline.html', headers: noCache },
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
