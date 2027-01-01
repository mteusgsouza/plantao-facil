import { test, expect, type Page } from '@playwright/test';
import { spDay } from './support/dates';
import { createFreshUser, type FreshUser } from './support/newUser';
import { adminClient, signedClient } from './support/session';

/**
 * Fluxo 8: ver a escala em qualquer mês (A-12) e o ano inteiro (C-12), e marcar férias longe. A escala começou há 200 dias: para trás os dados
 * vêm do banco (a falta antiga precisa aparecer); para a frente os plantões são gerados sem limite.
 */
const CYCLE_MS = 48 * 3_600_000;
const START = new Date(`${spDay(-200)}T07:00:00-03:00`);

let user: FreshUser | undefined;
test.afterEach(async () => {
  if (user) await adminClient().from('groups').delete().eq('created_by', user.id);
  await user?.dispose();
  user = undefined;
});

const yearOf = (d: Date) => Number(d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).slice(0, 4));
const label = (d: Date, options: Intl.DateTimeFormatOptions) =>
  d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', ...options });

/** Quantos plantões 12x36 começam no ano. */
function shiftsInYear(year: number): number {
  let n = 0;
  for (let t = START.getTime(); yearOf(new Date(t)) <= year; t += CYCLE_MS) if (yearOf(new Date(t)) === year) n++;
  return n;
}

async function goToYear(page: Page, year: number) {
  const title = page.locator('[data-slot="month-switcher-title"]');
  for (let shown = Number(await title.textContent()); shown !== year; shown += shown < year ? 1 : -1)
    await page.getByRole('button', { name: shown < year ? 'Próximo ano' : 'Ano anterior' }).click();
  await expect(title).toHaveText(String(year));
}

const openMonth = (page: Page, d: Date) =>
  page.getByRole('button', { name: new RegExp(`^${label(d, { month: 'long' })} ${yearOf(d)}: `) }).click();
const cell = (page: Page, d: Date) =>
  page
    .locator('[data-slot="month-cell"]:not([data-outside])')
    .and(page.getByLabel(label(d, { day: 'numeric', month: 'long' }), { exact: true }));

test('vê o ano inteiro, um mês antigo com a falta e um mês distante', async ({ browser }, testInfo) => {
  user = await createFreshUser(browser, testInfo.project.use, 'Ana Anual');
  const { page, id, email } = user;
  await adminClient().from('profiles').update({ onboarded_at: new Date().toISOString() }).eq('id', id);
  const client = await signedClient(email);
  const created = await client.rpc('create_personal_schedule', {
    p_name: 'Hospital Anual',
    p_color: 'sky',
    p_pattern: {
      kind: 'cycle',
      startTime: '07:00',
      anchorStart: START.toISOString(),
      dutyHours: 12,
      cycleHours: 48,
      label: '12x36',
    },
  });
  if (created.error) throw created.error;
  const { patternId } = created.data as { patternId: string };
  // Falta há ~180 dias: fora da janela que o app busca ao abrir.
  const missed = new Date(START.getTime() + 10 * CYCLE_MS);
  const stamp = missed.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).replaceAll('-', '');
  const absence = await client.rpc('set_shift_absence', {
    p_shift: `sh_${patternId}_${stamp}07`,
    p_type: 'absence',
    p_note: null,
  });
  if (absence.error) throw absence.error;

  await page.goto('/calendario');
  const year = page.getByRole('radio', { name: 'Ano', exact: true });
  await year.click();
  await expect(page.locator('[data-slot="mini-month"]')).toHaveCount(12);

  // Para trás: o ano da falta vem do banco (a falta não conta como plantão).
  await goToYear(page, yearOf(missed));
  const past = page.locator('[data-slot="my-year-section"]');
  await expect(past).toContainText(`${shiftsInYear(yearOf(missed)) - 1} plantões no ano`);
  await openMonth(page, missed);
  await expect(cell(page, missed).getByRole('img', { name: 'Diurno · Falta' })).toBeVisible();

  // Para a frente: dois anos adiante, sem limite.
  const far = new Date(START.getTime() + Math.ceil((2 * 365 * 86_400_000) / CYCLE_MS + 110) * CYCLE_MS);
  await year.click();
  await goToYear(page, yearOf(far));
  await expect(past).toContainText(`${shiftsInYear(yearOf(far))} plantões no ano`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await openMonth(page, far);
  await cell(page, far).click();
  await page.locator('[data-slot="day-panel"] a[href^="/plantao/"]').first().click();
  await expect(page.getByRole('heading', { name: 'Detalhe do plantão' })).toBeVisible();
  // Recarregar o plantão distante não o perde: a data vem no endereço.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Detalhe do plantão' })).toBeVisible();

  // Férias daqui a 250 dias, numa tela recém-aberta: os plantões de lá precisam virar folga.
  await page.goto('/escala');
  await page.getByRole('button', { name: 'Marcar férias' }).click();
  const vacation = page.getByRole('dialog', { name: 'Marcar férias' });
  await vacation.getByLabel('Primeiro dia').fill(spDay(250));
  await vacation.getByLabel('Último dia').fill(spDay(259));
  await expect(vacation).toContainText('10 dias de férias. 5 plantões viram folga.');
  await vacation.getByRole('button', { name: 'Marcar 10 dias de férias' }).click();
  await expect(page.getByText('Férias marcadas')).toBeVisible();
  const off = await adminClient()
    .from('shift_overrides')
    .select('id')
    .eq('assigned_user_id', id)
    .eq('status', 'day_off');
  expect(off.data).toHaveLength(5);
});
