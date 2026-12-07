import fs from 'node:fs';
import { adminClient, sessionCookies, TEST_PASSWORD } from './support/session';
import { AUTH_DIR, CONTEXT_FILE, PEOPLE, storageStatePath, type E2eContext, type PersonKey } from './support/users';

/**
 * Prepara o banco LOCAL: cria os usuários de teste (já com onboarding feito), grava a sessão de cada um em
 * `e2e/.auth/<pessoa>.json` (storageState). O grupo é montado pelo spec 01, pela interface. Os usuários são apagados no teardown.
 */
export default async function globalSetup() {
  const admin = adminClient();
  const runId = Date.now().toString(36);
  fs.rmSync(AUTH_DIR, { recursive: true, force: true });
  fs.mkdirSync(AUTH_DIR, { recursive: true });

  const userIds = {} as E2eContext['userIds'];
  const emails = {} as E2eContext['emails'];
  for (const person of Object.values(PEOPLE)) {
    const email = `e2e-${person.key}-${runId}@example.test`;
    const created = await admin.auth.admin.createUser({
      email,
      password: TEST_PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: person.name },
    });
    if (created.error || !created.data.user) throw created.error ?? new Error('Usuário não criado.');
    const id = created.data.user.id;
    // Primeiro acesso já concluído: sem isso o app manda para o onboarding.
    const done = await admin.from('profiles').update({ onboarded_at: new Date().toISOString() }).eq('id', id);
    if (done.error) throw done.error;
    userIds[person.key as PersonKey] = id;
    emails[person.key as PersonKey] = email;
    const cookies = await sessionCookies(email, 'localhost');
    fs.writeFileSync(storageStatePath(person.key), JSON.stringify({ cookies, origins: [] }));
  }

  const context: E2eContext = { runId, userIds, emails };
  fs.writeFileSync(CONTEXT_FILE, JSON.stringify(context));
}
