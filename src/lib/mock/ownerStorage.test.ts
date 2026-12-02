import { describe, expect, it } from 'vitest';
import { readOwned, storageKeyFor, type OwnerStorage } from './ownerStorage';
import { initialPersisted, STORAGE_KEY, type Persisted } from './persist';

function fakeStorage(init: Record<string, string> = {}): OwnerStorage & { data: Map<string, string> } {
  const data = new Map(Object.entries(init));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const withNote = (note: string): Persisted => {
  const p = initialPersisted();
  return { ...p, activeGroupId: note };
};

describe('ownerStorage', () => {
  it('chave por dono', () => {
    expect(storageKeyFor('u1')).toBe(`${STORAGE_KEY}:u1`);
  });

  it('sem nada ou inválido: começo limpo', () => {
    expect(readOwned(fakeStorage(), 'u1')).toEqual(initialPersisted());
    expect(readOwned(fakeStorage({ [storageKeyFor('u1')]: '{lixo' }), 'u1')).toEqual(initialPersisted());
  });

  it('adota o dado antigo uma única vez e remove a chave antiga', () => {
    const st = fakeStorage({ [STORAGE_KEY]: JSON.stringify(withNote('gA')) });
    expect(readOwned(st, 'A').activeGroupId).toBe('gA');
    expect(st.data.has(STORAGE_KEY)).toBe(false);
    expect(st.data.has(storageKeyFor('A'))).toBe(true);
    expect(readOwned(st, 'B')).toEqual(initialPersisted());
  });

  it('não remove a chave antiga se a gravação falhar', () => {
    const st = fakeStorage({ [STORAGE_KEY]: JSON.stringify(withNote('gA')) });
    st.setItem = () => {
      throw new Error('quota');
    };
    expect(readOwned(st, 'A').activeGroupId).toBe('gA');
    expect(st.data.has(STORAGE_KEY)).toBe(true);
  });

  it('dono com chave própria ignora a chave antiga', () => {
    const st = fakeStorage({
      [STORAGE_KEY]: JSON.stringify(withNote('velho')),
      [storageKeyFor('A')]: JSON.stringify(withNote('meu')),
    });
    expect(readOwned(st, 'A').activeGroupId).toBe('meu');
    expect(st.data.has(STORAGE_KEY)).toBe(true);
  });

  it('A sai, B entra, A volta e encontra os dados de A', () => {
    const st = fakeStorage();
    st.setItem(storageKeyFor('A'), JSON.stringify(withNote('gA')));
    st.setItem(storageKeyFor('B'), JSON.stringify(withNote('gB')));
    expect(readOwned(st, 'B').activeGroupId).toBe('gB');
    expect(readOwned(st, 'A').activeGroupId).toBe('gA');
  });
});
