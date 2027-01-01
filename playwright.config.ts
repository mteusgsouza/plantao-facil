import { defineConfig, devices } from '@playwright/test';
import { localSupabase } from './e2e/support/localSupabase';

/**
 * Testes e2e (H-01). Rodam SÓ contra o ambiente local: `next build` + `next start` numa porta própria (3200, nunca a 3111 do preview)
 * apontando para o Supabase local. Veja README › Testes e2e. Não fazem parte do `npm run check`.
 */
const PORT = Number(process.env.E2E_PORT ?? 3200);
const BASE_URL = `http://localhost:${PORT}`;
const supabase = localSupabase();

const mobile = { ...devices['Pixel 5'], viewport: { width: 375, height: 812 } };

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  outputDir: './test-results',
  globalSetup: './e2e/global-setup.ts',
  globalTeardown: './e2e/global-teardown.ts',
  // Os fluxos compartilham o mesmo grupo criado no setup e dependem uns dos outros em ordem.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: { baseURL: BASE_URL, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', trace: 'retain-on-failure' },
  projects: [
    // Celular 375x812 (viewport do projeto, CLAUDE.md); é o que vale para o produto.
    // O projeto "grupo" monta o grupo pela interface (fluxo 1); os demais usam esse grupo e só rodam se ele passar.
    { name: 'grupo', testMatch: '**/01-grupo.spec.ts', use: { ...mobile } },
    { name: 'mobile', testMatch: '**/{0[2-9],1[0-9]}-*.spec.ts', dependencies: ['grupo'], use: { ...mobile } },
  ],
  webServer: {
    // Build de produção + `next start`: é o que roda na Vercel e é onde o service worker (offline) se registra.
    command: `npm run build && npx next start -p ${PORT}`,
    url: `${BASE_URL}/login`,
    reuseExistingServer: false,
    timeout: 600_000,
    env: {
      // Sobrescreve o `.env.local` (que aponta para o projeto de verdade): o processo tem prioridade sobre os arquivos.
      NEXT_PUBLIC_SUPABASE_URL: supabase.url,
      SUPABASE_URL: supabase.url,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: supabase.publishableKey,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: '',
      SUPABASE_SERVICE_ROLE_KEY: '',
      SUPABASE_SECRET_KEY: '',
    },
  },
});
