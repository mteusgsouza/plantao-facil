import { expect, type Page } from '@playwright/test';

export const WEEKDAYS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'] as const;
export type Weekday = (typeof WEEKDAYS)[number];

const next = (page: Page) => page.getByRole('button', { name: 'Continuar', exact: true }).click();

/** Etapa 1 do onboarding ("Olá, fulano"). */
export async function confirmIdentity(page: Page, url = '/onboarding') {
  await page.goto(url);
  await page.getByRole('button', { name: 'Confirmar e continuar' }).click();
}

/** Assistente de escala: dias fixos da semana, turno diurno. `final` é o texto do botão do último passo. */
export async function fillWeekdaySchedule(page: Page, days: Weekday[], final: string) {
  await page.getByRole('radio', { name: /Dias fixos da semana/ }).click();
  await next(page);
  await page.getByRole('radio', { name: /Diurno/ }).click();
  await next(page);
  for (const day of days) await page.getByRole('button', { name: day, exact: true }).click();
  await next(page);
  await page.getByRole('button', { name: final }).click();
}

/** A gerente cria o grupo (também faz plantão) e cadastra a própria escala. */
export async function createGroupWithSchedule(page: Page, groupName: string, days: Weekday[]) {
  await confirmIdentity(page);
  await page.getByRole('radio', { name: /Criar grupo/ }).click();
  await page.getByLabel('Nome do grupo').fill(groupName);
  await page.getByRole('radio', { name: /Sim, também faço plantão/ }).click();
  await page.getByRole('button', { name: 'Criar grupo', exact: true }).click();
  await next(page);
  await page.getByRole('button', { name: 'Cadastrar minha escala' }).click();
  await fillWeekdaySchedule(page, days, 'Salvar escala');
  await expect(page.getByText('Seus plantões já aparecem no calendário.')).toBeVisible();
}

/** Muda para a visão de gerente (a aba "Membros" da área do gerente tem o botão "Convidar") e lê o código do convite. */
export async function readInviteCode(page: Page): Promise<string> {
  await page.goto('/gerente/membros');
  await ensureManagerView(page);
  await page.getByRole('button', { name: 'Convidar' }).click();
  const text = await page.getByRole('dialog').innerText();
  const code = /[A-Z]{1,3}-\d{4}/.exec(text)?.[0];
  if (!code) throw new Error('Código de convite não encontrado no diálogo.');
  return code;
}

/** Membro entra pelo código do convite e informa a escala; fica aguardando o gerente. */
export async function joinWithCode(page: Page, code: string, days: Weekday[]) {
  await confirmIdentity(page, `/onboarding?code=${code}`);
  await page.getByRole('button', { name: 'Pedir para entrar' }).click();
  await next(page);
  await page.getByRole('button', { name: 'Informar minha escala' }).click();
  await fillWeekdaySchedule(page, days, 'Enviar pedido');
  await expect(page.getByText('Entrada aguardando aprovação')).toBeVisible();
}

/** O gerente aprova o primeiro pedido de escala pendente (entrada no grupo). */
export async function approveNextScale(page: Page) {
  await page.goto('/gerente/pedidos?tab=escalas');
  await page.getByRole('button', { name: 'Aprovar' }).first().click();
  await expect(page.getByText(/Escala aprovada/)).toBeVisible();
}

/** Garante a visão de gerente numa tela da área do gerente (o botão só aparece se ela ainda não estiver ativa). */
export async function ensureManagerView(page: Page) {
  const enter = page.getByRole('button', { name: 'Ver como gerente' });
  const marker = page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('link', { name: 'Lotação' });
  await enter.or(marker).waitFor();
  if (await enter.isVisible()) await enter.click();
  await expect(marker).toBeVisible();
}
