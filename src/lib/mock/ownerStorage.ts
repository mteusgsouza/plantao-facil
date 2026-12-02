import { parsePersisted, STORAGE_KEY, type Persisted } from './persist';

export type OwnerStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Chave do localStorage do dono (uuid do usuário logado). */
export const storageKeyFor = (uid: string) => `${STORAGE_KEY}:${uid}`;

/**
 * Lê o estado do dono. Se ele ainda não tem chave própria e existe dado na chave antiga (sem dono), adota esse dado
 * uma única vez: grava na chave do dono e só então remove a antiga. Sem nada (ou inválido), começo limpo.
 */
export function readOwned(storage: OwnerStorage, uid: string): Persisted {
  const key = storageKeyFor(uid);
  const own = storage.getItem(key);
  if (own !== null) return parsePersisted(own);
  const legacy = storage.getItem(STORAGE_KEY);
  if (legacy === null) return parsePersisted(null);
  const adopted = parsePersisted(legacy);
  try {
    storage.setItem(key, JSON.stringify(adopted));
    storage.removeItem(STORAGE_KEY);
  } catch {
    /* quota/privado: usa em memória e tenta adotar de novo na próxima leitura */
  }
  return adopted;
}
