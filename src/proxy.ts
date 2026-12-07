import type { NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/proxy';

/** Proxy do Next 16 (antigo middleware): renova a sessão do Supabase e protege as rotas do app. */
export function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Tudo, exceto arquivos estáticos, imagens e ícones do PWA.
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|cache-policy.js|offline.html|icon.*|apple-touch-icon.*|google-g.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
