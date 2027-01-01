import path from 'node:path';
import { defineConfig } from 'vitest/config';

// Fuso do projeto (CLAUDE.md: America/Sao_Paulo). Testes e seed montam datas com `new Date(y, m, d, h)` (hora
// local); sem fixar, o CI (UTC) interpreta "23h" como 20h em SP e quebra testes de silêncio/lembrete.
// Definido aqui, antes de os workers nascerem, para valer igual no Windows, no Linux e no CI.
process.env.TZ = 'America/Sao_Paulo';

export default defineConfig({
  // e2e/ é do Playwright (npm run test:e2e); o Vitest não pode pegar esses specs.
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  test: {
    exclude: ['.claude/**', 'e2e/**', 'node_modules/**', '.next/**'],
    // Fixa o relógio central (`lib/clock`) em SEED_NOW: testes não dependem do dia em que rodam.
    setupFiles: ['./src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      // _shared = lógica pura da Edge Function `google-sync` (A-18), importada pelo Deno e testada aqui.
      include: ['src/lib/**/*.{ts,tsx}', 'supabase/functions/_shared/**/*.ts'],
      exclude: [
        'src/lib/mock/seed.ts',
        'src/lib/utils.ts',
        'src/lib/types.ts',
        // Provider React + useSyncExternalStore sobre localStorage: so cola. A logica pura mora em
        // mock/persist.ts e mock/actions/** (testadas); cobrir o provider exigiria jsdom + testing-library.
        'src/lib/mock/store.tsx',
        // Costura entre o store e as actions puras (mesmas chamadas de antes, só que agrupadas).
        'src/lib/mock/mockFallbacks.ts',
        // Provider do next-themes + efeito que sincroniza o <meta theme-color>: só cola, sem regra de negócio.
        'src/lib/ui/theme-provider.tsx',
        // Cola com o Supabase (clientes, cookies do proxy, hook de perfil e OAuth): depende de rede/navegador/Next.
        // As regras puras de rota e perfil ficam em auth/routes.ts e auth/profile.ts (testadas).
        'src/lib/supabase/client.ts',
        'src/lib/supabase/server.ts',
        'src/lib/supabase/proxy.ts',
        'src/lib/auth/useAuthProfile.ts',
        // Hooks React de cola (efeitos do navegador / estado de UI), sem regra de negócio.
        'src/lib/groups/useRemoteGroupsSync.ts',
        // Regras em mock/shiftRange.ts e schedule/window.ts (testadas).
        'src/lib/mock/useShiftRange.ts',
        // Push no navegador (permissão, service worker, PushManager) e seu hook: só cola. As regras puras (suporte,
        // chave VAPID, inscrição) ficam em notifications/push.ts (testado); a cola do store em mock/remoteNotifications.ts.
        'src/lib/notifications/pushClient.ts',
        'src/lib/notifications/usePushState.ts',
        'src/lib/groups/notificationsApi.ts',
        'src/lib/ui/useBusy.ts',
        // Registro do service worker no navegador (A-05): só cola. A regra de cache é public/cache-policy.js (testada).
        'src/lib/pwa/ServiceWorkerRegister.tsx',
        // Convite de instalar e de avisos (A-19, N-08): eventos do navegador e hook de UI (cola). Regras em pwa/install.ts
        // e notifications/pushPrompt.ts (testadas).
        'src/lib/pwa/installPrompt.ts',
        'src/lib/pwa/useAppPrompt.ts',
        // Google Agenda no navegador: chamadas ao Supabase e hook de UI (cola). Regras puras em google/integration.ts e
        // google/connectReturn.ts (testadas); a sincronização é a Edge Function (supabase/functions/_shared, testada).
        'src/lib/google/api.ts',
        'src/lib/google/useGoogleIntegration.ts',
        '**/*.test.{ts,tsx}',
        '**/*.d.ts',
      ],
      thresholds: { lines: 80, functions: 80, statements: 80, branches: 70 },
    },
  },
});
