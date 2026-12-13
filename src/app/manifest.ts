import type { MetadataRoute } from 'next';
import { MANIFEST_BACKGROUND, THEME_COLORS } from '@/lib/ui/theme';

// PWA: manifest + ícones + service worker (public/sw.js): push (A-17) e offline seguro, só assets e página offline (A-05).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Meu Plantão',
    short_name: 'Meu Plantão',
    description: 'Escalas de plantão, trocas e lotação para equipes de saúde.',
    lang: 'pt-BR',
    // `id` explícito = o mesmo que o Chrome já calculava (start_url): quem instalou continua com o mesmo app.
    id: '/calendario',
    start_url: '/calendario',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: MANIFEST_BACKGROUND,
    theme_color: THEME_COLORS.light,
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
    ],
  };
}
