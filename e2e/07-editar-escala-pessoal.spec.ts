import { test, expect, type Page } from '@playwright/test';
import { createFreshUser, type FreshUser } from './support/newUser';
import { createPersonalSchedule } from './support/personalSchedule';
import { adminClient } from './support/session';

/**
 * Fluxo 7: editar a escala pessoal (P-09, A-26). Vale na hora, sem pedido; bater com outra escala só avisa; o assistente
 * abre limpo em cada escala (o Next guarda a tela escondida com o estado dela) e voltar não reabre o que já foi salvo.
 */
let user: FreshUser | undefined;
test.afterEach(async () => {
  if (user) await adminClient().from('groups').delete().eq('created_by', user.id);
  await user?.dispose();
  user = undefined;
});

/** Passos do assistente até a revisão: escala, Diurno, a partir de amanhã. */
async function fillDaySchedule(page: Page, scale: RegExp) {
  const next = () => page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await page.getByRole('radio', { name: scale }).click();
  await next();
  await page.getByRole('radio', { name: /Diurno/ }).click();
  await next();
  await page.getByRole('radio', { name: /Amanhã/ }).click();
  await next();
}

test('editar vale na hora, só avisa quando bate com outra escala e o assistente abre limpo', async ({
  browser,
}, testInfo) => {
  user = await createFreshUser(browser, testInfo.project.use, 'Duda Dupla');
  const { page, id: userId, email } = user;
  const admin = adminClient();
  await admin.from('profiles').update({ onboarded_at: new Date().toISOString() }).eq('id', userId);
  const hospital = await createPersonalSchedule(email, { name: 'Hospital A', color: 'sky', startTime: '07:00' });
  const clinic = await createPersonalSchedule(email, { name: 'Clínica B', color: 'lime', startTime: '19:00' });
  const card = (id: string) => page.locator(`#escala-${id}`);
  const edit = (id: string) => card(id).getByRole('link', { name: 'Mudar escala' }).click();
  const scaleStep = page.getByRole('heading', { name: 'Como é a sua escala?' });
  const save = page.getByRole('button', { name: 'Salvar escala' });

  // Hospital A: 12x36 vira 12x60, direto.
  await page.goto('/escala');
  await edit(hospital);
  await fillDaySchedule(page, /12x60/);
  await expect(page.locator('[data-slot="overlap-alert"]')).toHaveCount(0);
  await save.click();
  await expect(page.getByText(/Escala 12x60.* salva/)).toBeVisible();
  await expect(card(hospital)).toContainText('12x60');

  // Clínica B, sem recarregar: começa do zero. O mesmo horário da Hospital A avisa e deixa salvar.
  await edit(clinic);
  await expect(scaleStep).toBeVisible();
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0);
  await fillDaySchedule(page, /12x36/);
  const alert = page.locator('[data-slot="overlap-alert"]');
  await expect(alert).toContainText('Hospital A');
  await expect(alert).toContainText('Dá para salvar mesmo assim');
  await save.click();
  await expect(page.getByText(/Escala 12x36.* salva/)).toBeVisible();

  // Com as duas batendo, ainda dá para corrigir; e voltar não reabre o assistente salvo.
  await edit(clinic);
  await expect(scaleStep).toBeVisible();
  await fillDaySchedule(page, /24x72/);
  await save.click();
  await expect(page.getByText(/Escala 24x72.* salva/)).toBeVisible();
  await expect(card(clinic)).toContainText('24x72');
  await page.goBack();
  await expect(page).toHaveURL(/\/escala$/);

  // Nada virou pedido: uma regra ativa por escala.
  const requests = await admin.from('pattern_requests').select('id').eq('user_id', userId);
  expect(requests.data).toEqual([]);
  const active = await admin.from('schedule_patterns').select('label').eq('user_id', userId).eq('active', true);
  expect(active.data?.map((p) => p.label).sort()).toEqual(['12x60', '24x72']);
});
