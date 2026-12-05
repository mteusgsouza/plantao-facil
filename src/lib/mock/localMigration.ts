import { toast } from 'sonner';
import { requestPatternRemote } from '../groups/api';
import { planLocalPatternMigration, runLocalMigration } from '../groups/migrateLocal';
import type { RemoteSession } from '../groups/sync';
import type { MockState } from '../types';

export interface LocalMigrationDeps {
  getState: () => MockState;
  /** Dono atual dos dados locais (`undefined`/`null` = ainda não sabemos / sem sessão). */
  getOwner: () => string | null | undefined;
  refresh: () => Promise<void>;
}

/**
 * Cola do store: envia a escala local ao banco (uma vez por grupo e sessão), avisa com um toast discreto e recarrega.
 * A decisão de quem migrar está em `planLocalPatternMigration` (pura e testada).
 */
export function createLocalMigration(d: LocalMigrationDeps) {
  const skip = new Set<string>();
  return async (session: RemoteSession): Promise<void> => {
    const plan = planLocalPatternMigration(d.getState(), session.snapshot, session.authUserId);
    if (!plan.length) return;
    const owner = d.getOwner();
    const done = await runLocalMigration(plan, { send: requestPatternRemote, skip });
    if (!done.length || d.getOwner() !== owner) return;
    for (const r of done) {
      const name = d.getState().groups.find((g) => g.id === r.groupId)?.name ?? 'o grupo';
      toast(r.applied ? `Sua escala em ${name} foi salva no grupo.` : `Sua escala em ${name} foi enviada ao gerente.`);
    }
    await d.refresh();
  };
}
