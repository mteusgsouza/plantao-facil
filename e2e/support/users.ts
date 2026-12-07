import path from 'node:path';

/** Pessoas de teste. O app só tem login com Google; no e2e a sessão é injetada (veja `global-setup.ts`). */
export const PEOPLE = {
  gerente: { key: 'gerente', name: 'Ana Gerente' },
  membro: { key: 'membro', name: 'Bruno Membro' },
  colega: { key: 'colega', name: 'Carla Colega' },
} as const;

export type PersonKey = keyof typeof PEOPLE;

export const AUTH_DIR = path.join(__dirname, '..', '.auth');
export const storageStatePath = (key: PersonKey) => path.join(AUTH_DIR, `${key}.json`);
export const CONTEXT_FILE = path.join(AUTH_DIR, 'context.json');

/** O que o setup deixa pronto para os specs. */
export interface E2eContext {
  runId: string;
  userIds: Record<PersonKey, string>;
  emails: Record<PersonKey, string>;
}
