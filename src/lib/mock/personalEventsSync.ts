import { toast } from 'sonner';
import { deletePersonalEventRemote, insertPersonalEventsRemote } from '../agenda/api';
import { eventsToUpload, isUuid, markUploaded, runEventsUpload } from '../agenda/personalEvents';
import type { RemoteSession } from '../groups/sync';
import type { MockState } from '../types';
import { addPersonalEvent, removePersonalEvent, type AddPersonalEventInput } from './actions';

export interface PersonalEventsSyncDeps {
  getState: () => MockState;
  /** Dono atual dos dados locais (`undefined`/`null` = ainda não sabemos / sem sessão). */
  getOwner: () => string | null | undefined;
  getSession: () => RemoteSession | null;
  update: (fn: (s: MockState) => MockState) => void;
  refresh: () => Promise<void>;
}

const SAVE_ERROR = 'Não foi possível guardar seus compromissos na conta. Eles continuam neste aparelho.';

/**
 * Cola do store (A-13): envia ao banco os compromissos locais que ainda não estão lá (os criados agora e os antigos do
 * aparelho) e mantém o resto em dia. O que decide o que enviar é puro e testado (`eventsToUpload`); falha não perde
 * nada (o compromisso segue local e pendente) e não é repetida na mesma sessão.
 */
export function createPersonalEventsSync(d: PersonalEventsSyncDeps) {
  const skip = new Set<string>();

  const flush = async (session: RemoteSession | null = d.getSession()): Promise<void> => {
    if (!session) return;
    const plan = eventsToUpload(d.getState().personalEvents, session.snapshot.personalEvents ?? [], session.authUserId);
    if (!plan.length) return;
    const owner = d.getOwner();
    const { sent, failed } = await runEventsUpload(plan, { send: insertPersonalEventsRemote, skip });
    if (d.getOwner() !== owner) return;
    if (failed.length) toast.error(SAVE_ERROR);
    if (!sent.length) return;
    d.update((s) => ({ ...s, personalEvents: markUploaded(s.personalEvents, sent) }));
    await d.refresh();
  };

  return {
    flush,
    addPersonalEvent: (input: AddPersonalEventInput, newLocalId: () => string): string => {
      const logged = typeof d.getOwner() === 'string';
      const id = logged ? crypto.randomUUID() : newLocalId();
      d.update((s) => {
        const next = addPersonalEvent(s, id, input);
        return logged
          ? { ...next, personalEvents: next.personalEvents.map((e) => (e.id === id ? { ...e, pending: true } : e)) }
          : next;
      });
      if (logged) void flush();
      return id;
    },
    removePersonalEvent: (id: string): void => {
      d.update((s) => removePersonalEvent(s, id));
      if (!isUuid(id) || typeof d.getOwner() !== 'string') return;
      void deletePersonalEventRemote(id).then((r) => {
        if (!r.ok) toast.error('Não foi possível apagar o compromisso da conta.');
        return d.refresh();
      });
    },
  };
}
