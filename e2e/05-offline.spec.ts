import { test, expect } from './support/fixtures';

/**
 * H-03 / A-05: o service worker guarda só assets estáticos e a página offline. Sem rede, abrir uma tela mostra a página
 * offline amigável; nenhuma página da pessoa fica no cache.
 */
test('sem rede aparece a página offline e o cache não guarda dados da pessoa', async ({ as }) => {
  const bruno = await as('membro');
  await bruno.goto('/calendario');
  await bruno.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  // O service worker assume a página depois da ativação; recarrega até ele controlar.
  await bruno.reload();
  await expect.poll(() => bruno.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  const cached = await bruno.evaluate(async () => {
    const names = await caches.keys();
    const lists = await Promise.all(
      names.map(async (name) => (await (await caches.open(name)).keys()).map((r) => new URL(r.url).pathname)),
    );
    return lists.flat();
  });
  expect(cached).toContain('/offline.html');
  const allowed = (p: string) =>
    p === '/offline.html' || p.startsWith('/_next/static/') || /^\/(icon|apple-touch-icon)/.test(p);
  expect(cached.filter((p) => !allowed(p))).toEqual([]);

  await bruno.context().setOffline(true);
  await bruno.goto('/calendario');
  await expect(bruno.getByRole('heading', { name: 'Você está sem conexão' })).toBeVisible();
  await expect(bruno.getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
  await bruno.context().setOffline(false);
});
