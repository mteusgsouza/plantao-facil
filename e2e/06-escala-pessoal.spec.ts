import { test, expect } from '@playwright/test';
import { createFreshUser, type FreshUser } from './support/newUser';

/**
 * Fluxo 6: escala individual (sem grupo, P-09). Usuário novo escolhe "Só minha escala", cadastra um 12x36, vê os
 * plantões na agenda, registra troca com um contato pessoal, marca folga, e a tela do grupo não mostra a escala pessoal.
 */
let user: FreshUser | undefined;
test.afterEach(async () => {
  await user?.dispose();
  user = undefined;
});

test('usuário sem grupo cadastra escala pessoal, registra troca e folga', async ({ browser }, testInfo) => {
  user = await createFreshUser(browser, testInfo.project.use, 'Davi Solo');
  const page = user.page;
  const next = () => page.getByRole('button', { name: 'Continuar', exact: true }).click();

  // Onboarding: só a escala pessoal.
  await page.goto('/onboarding');
  await page.getByRole('button', { name: 'Confirmar e continuar' }).click();
  await page.getByRole('radio', { name: /Só minha escala/ }).click();
  await next();
  await next(); // permissões
  await page.getByRole('button', { name: 'Cadastrar minha escala' }).click();
  await expect(page).toHaveURL(/\/escala\/nova\?from=onboarding&personal=new/);

  // Assistente: nome, 12x36, turno, dia de início, revisão.
  await page.getByLabel('Nome da escala').fill('Hospital e2e');
  await next();
  await page.getByRole('radio', { name: /12x36/ }).click();
  await next();
  await page.getByRole('radio', { name: /Diurno/ }).click();
  await next();
  await page.getByRole('radio', { name: /Amanhã/ }).click();
  await next();
  await page.getByRole('button', { name: 'Salvar escala' }).click();

  // Agenda com os plantões.
  await expect(page).toHaveURL(/\/calendario/);
  await page.getByRole('radio', { name: 'Lista' }).click();
  const shifts = page.locator('a[href^="/plantao/"]');
  await expect(shifts.first()).toBeVisible();
  await shifts.first().click();

  // Registrar troca com contato novo.
  await page.getByRole('button', { name: 'Registrar troca' }).click();
  const swap = page.getByRole('dialog', { name: 'Registrar troca' });
  await swap.getByRole('button', { name: 'Novo contato' }).click();
  const contact = page.getByRole('dialog', { name: 'Novo contato' });
  await contact.getByLabel('Nome').fill('Marina Troca');
  await contact.getByRole('radiogroup', { name: 'Cor do contato' }).getByRole('radio').nth(1).click();
  await contact.getByRole('radiogroup', { name: 'Ícone' }).getByRole('radio').nth(1).click();
  await contact.getByRole('button', { name: 'Salvar contato' }).click();
  await swap.getByRole('button', { name: 'Registrar troca' }).click();
  await expect(page.getByText('Você passou este plantão para Marina Troca')).toBeVisible();

  // Desfazer a troca.
  await page.getByRole('button', { name: 'Desfazer troca' }).click();
  await page.getByRole('dialog', { name: 'Desfazer troca?' }).getByRole('button', { name: 'Desfazer troca' }).click();
  await expect(page.getByText('Você passou este plantão para')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Registrar troca' })).toBeVisible();

  // Folga em outro plantão.
  await page.goto('/calendario');
  await page.getByRole('radio', { name: 'Lista' }).click();
  await page.locator('a[href^="/plantao/"]').nth(1).click();
  await page.getByRole('button', { name: 'Marcar folga' }).click();
  await expect(page.getByRole('button', { name: 'Desfazer folga' })).toBeVisible();
  await page.getByRole('button', { name: 'Desfazer folga' }).click();
  await expect(page.getByRole('button', { name: 'Marcar folga' })).toBeVisible();

  // Grupo: sem a escala pessoal, sem rolagem horizontal.
  await page.goto('/grupo');
  await expect(page.getByText('Você não participa de nenhum grupo')).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Entrar com código/ }).or(page.getByText('Entrar com código')),
  ).toBeVisible();
  await expect(page.getByText('Hospital e2e')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});
