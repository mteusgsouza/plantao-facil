import type { Browser, Page } from '@playwright/test';
import { adminClient, sessionCookies, TEST_PASSWORD } from './session';

export interface FreshUser {
  id: string;
  email: string;
  page: Page;
  /** Fecha o contexto e apaga o usuário (e, em cascata, perfil, escalas e contatos) do banco local. */
  dispose: () => Promise<void>;
}

const HIDE_DEV_OVERLAY = `
  const style = document.createElement('style');
  style.textContent = 'nextjs-portal { display: none !important; }';
  document.addEventListener('DOMContentLoaded', () => document.head.appendChild(style));
`;

/** Cria um usuário NOVO no banco local, sem onboarding feito (para testar o primeiro acesso), já logado. */
export async function createFreshUser(
  browser: Browser,
  use: Parameters<Browser['newContext']>[0],
  fullName: string,
): Promise<FreshUser> {
  const admin = adminClient();
  const email = `e2e-novo-${Date.now().toString(36)}@example.test`;
  const created = await admin.auth.admin.createUser({
    email,
    password: TEST_PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (created.error || !created.data.user) throw created.error ?? new Error('Usuário não criado.');
  const id = created.data.user.id;
  const cookies = await sessionCookies(email, 'localhost');
  const context = await browser.newContext({ ...use, storageState: { cookies, origins: [] } });
  await context.addInitScript(HIDE_DEV_OVERLAY);
  const page = await context.newPage();
  return {
    id,
    email,
    page,
    dispose: async () => {
      await context.close();
      // Apagar o usuário não apaga a foto enviada (A-30).
      await admin.storage.from('avatars').remove([`${id}/avatar.jpg`]);
      await admin.auth.admin.deleteUser(id);
    },
  };
}
