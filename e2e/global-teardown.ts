import fs from 'node:fs';
import { adminClient } from './support/session';
import { CONTEXT_FILE, type E2eContext } from './support/users';

/** Remove do banco LOCAL os usuários criados pelo setup (e, em cascata, perfis, vínculos e escalas deles). */
export default async function globalTeardown() {
  if (!fs.existsSync(CONTEXT_FILE)) return;
  const context = JSON.parse(fs.readFileSync(CONTEXT_FILE, 'utf8')) as E2eContext;
  const admin = adminClient();
  const groups = await admin.from('groups').select('id').in('created_by', Object.values(context.userIds));
  if (groups.data?.length) {
    await admin
      .from('groups')
      .delete()
      .in(
        'id',
        groups.data.map((g) => g.id),
      );
  }
  for (const id of Object.values(context.userIds)) await admin.auth.admin.deleteUser(id);
}
