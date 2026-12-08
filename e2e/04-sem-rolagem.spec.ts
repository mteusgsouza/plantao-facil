import type { Page } from '@playwright/test';
import { test, expect } from './support/fixtures';
import { ensureManagerView } from './support/onboarding';

const MEMBER_PAGES = [
  '/calendario',
  '/grupo',
  '/pedidos',
  '/meu-mes',
  '/mais',
  '/notificacoes',
  '/escala',
  '/escala/adicionar',
  '/trocas/nova',
];
const MANAGER_PAGES = ['/gerente', '/gerente/membros', '/gerente/pedidos', '/gerente/extra', '/gerente/relatorio'];

async function expectNoHorizontalScroll(page: Page, path: string) {
  await page.goto(path);
  await page.getByRole('navigation', { name: 'Navegação principal' }).waitFor();
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width, `${path} rolou na horizontal (${width}px)`).toBeLessThanOrEqual(375);
}

test('telas do membro cabem em 375px', async ({ as }) => {
  const bruno = await as('membro');
  for (const path of MEMBER_PAGES) await expectNoHorizontalScroll(bruno, path);
});

test('telas do gerente cabem em 375px', async ({ as }) => {
  const ana = await as('gerente');
  await ana.goto('/gerente/membros');
  await ensureManagerView(ana);
  for (const path of MANAGER_PAGES) await expectNoHorizontalScroll(ana, path);
});

test('landing e login (sem sessão) cabem em 375px', async ({ browser }, testInfo) => {
  const context = await browser.newContext(testInfo.project.use);
  const page = await context.newPage();
  for (const path of ['/', '/login']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(375);
  }
  await context.close();
});
