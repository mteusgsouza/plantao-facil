import type { MetadataRoute } from 'next';

// TODO(pwa): service worker / offline (serwist) fica para uma etapa futura. Hoje só há manifest + ícones.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Escala',
    short_name: 'Escala',
    description: 'Escalas de plantão, trocas e lotação para equipes de saúde.',
    lang: 'pt-BR',
    start_url: '/calendario',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#ffffff',
    theme_color: '#4338ca',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
    ],
  };
}
