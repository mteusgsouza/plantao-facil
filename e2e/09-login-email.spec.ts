import type { Page } from '@playwright/test';
import { test, expect } from './support/fixtures';
import { readEmailCode } from './support/mailbox';
import { adminClient } from './support/session';

/**
 * Fluxo 9 (A-27): cadastro com e-mail e código, onboarding com o nome, sair, entrar com a senha, senha errada e
 * "Esqueci a senha". Tudo pela tela; os códigos são lidos no Mailpit local.
 */
const email = `e2e-email-${Date.now().toString(36)}@example.com`;
const FIRST_PASSWORD = 'e2e-local-only-Um1';
const NEW_PASSWORD = 'e2e-local-only-Dois2';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

async function openEmailSignIn(page: Page) {
  await page.goto('/login');
  await button(page, 'Entrar com e-mail').click();
}

async function signIn(page: Page, password: string) {
  await page.getByLabel('E-mail', { exact: true }).fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(password);
  await button(page, 'Entrar').click();
}

async function signOut(page: Page) {
  await page.goto('/mais');
  await button(page, 'Sair').click();
  await expect(page).toHaveURL(/\/login$/);
}

async function signUp(page: Page) {
  await openEmailSignIn(page);
  await button(page, 'Criar conta').click();
  await page.getByLabel('E-mail', { exact: true }).fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(FIRST_PASSWORD);
  await button(page, 'Criar conta').click();
  await expect(page.getByRole('heading', { name: 'Confirme seu e-mail' })).toBeVisible();
  await page.getByLabel('Código de 6 números').fill(await readEmailCode(email, /Seu código/));
  await button(page, 'Confirmar').click();
  await expect(page).toHaveURL(/\/onboarding/);
}

/** Conta sem nome: o campo vem vazio (nunca o e-mail) e é obrigatório. */
async function onboardAlone(page: Page) {
  const name = page.getByLabel('Como você quer ser chamado');
  await expect(name).toHaveValue('');
  await expect(button(page, 'Confirmar e continuar')).toBeDisabled();
  await name.fill('Elisa E-mail');
  await button(page, 'Confirmar e continuar').click();
  await page.getByRole('radio', { name: /Só minha escala/ }).click();
  await button(page, 'Continuar').click();
  await expect(page.getByRole('heading', { name: 'Permissões' })).toBeVisible();
  await button(page, 'Continuar').click();
  await button(page, 'Pular').click();
  await expect(page).toHaveURL(/\/calendario/);
}

test.afterAll(async () => {
  const admin = adminClient();
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const user = data.users.find((u) => u.email === email);
  if (user) await admin.auth.admin.deleteUser(user.id);
});

test('conta com e-mail: cadastro, entrada, senha errada e nova senha', async ({ page }) => {
  await signUp(page);
  await onboardAlone(page);
  await page.goto('/mais');
  await expect(page.getByText('Elisa E-mail')).toBeVisible();

  // Cadastro com e-mail que já tem conta: mesma tela do código, sem dizer que a conta existe.
  await signOut(page);
  await openEmailSignIn(page);
  await button(page, 'Criar conta').click();
  await page.getByLabel('E-mail', { exact: true }).fill(email);
  await page.getByLabel('Senha', { exact: true }).fill('outra-senha-123');
  await button(page, 'Criar conta').click();
  await expect(page.getByRole('heading', { name: 'Confirme seu e-mail' })).toBeVisible();

  await openEmailSignIn(page);
  await signIn(page, 'senha-errada-123');
  await expect(page.getByRole('alert').filter({ hasText: 'E-mail ou senha incorretos' })).toBeVisible();
  await page.getByLabel('Senha', { exact: true }).fill(FIRST_PASSWORD);
  await button(page, 'Entrar').click();
  await expect(page).toHaveURL(/\/calendario/);

  await signOut(page);
  await openEmailSignIn(page);
  await button(page, 'Esqueci a senha').click();
  await page.getByLabel('E-mail', { exact: true }).fill(email);
  await button(page, 'Enviar código').click();
  await expect(page.getByRole('heading', { name: 'Nova senha' })).toBeVisible();
  await page.getByLabel('Código de 6 números').fill(await readEmailCode(email, /nova senha/));
  await page.getByLabel('Nova senha', { exact: true }).fill(NEW_PASSWORD);
  await button(page, 'Salvar e entrar').click();
  await expect(page).toHaveURL(/\/calendario/);
});
