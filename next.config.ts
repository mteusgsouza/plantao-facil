import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // A integração Vercel ↔ Supabase cria `SUPABASE_URL` (sem prefixo público). A URL do projeto é pública por natureza:
  // expõe para o navegador como `NEXT_PUBLIC_SUPABASE_URL` quando ela não vier definida.
  env: {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '',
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
