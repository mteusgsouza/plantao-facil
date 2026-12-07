import { nextBrunoOffDay } from './support/dates';
import { test, expect } from './support/fixtures';
import { ensureManagerView } from './support/onboarding';

/**
 * Fluxo 3 (H-01): a gerente convoca um extra num turno abaixo do mínimo (terça ou quinta, diurno: Ana e Carla de 3) e
 * Bruno, que está de folga, aceita.
 */
test('gerente convoca extra num turno descoberto e o membro aceita', async ({ as }) => {
  const ana = await as('gerente');
  const bruno = await as('membro');
  const day = nextBrunoOffDay();

  await ana.goto('/gerente/extra');
  await ensureManagerView(ana);
  await ana.getByLabel('Dia').fill(day.iso);
  await expect(ana.getByText('Turno terá 2/3')).toBeVisible();
  await ana.getByRole('checkbox', { name: /Bruno/ }).click();
  await ana.getByRole('button', { name: 'Enviar convites' }).click();
  await expect(ana.getByText('Nenhum extra ainda')).toBeHidden();

  await bruno.goto('/calendario');
  await bruno.getByRole('button', { name: 'Aceitar', exact: true }).first().click();
  await expect(bruno.getByRole('button', { name: 'Aceitar', exact: true })).toHaveCount(0);
  await bruno.getByRole('radio', { name: 'Lista' }).click();
  await expect(bruno.getByText(day.label)).toBeVisible();
});
