import type { Profile } from './profile';

type Listener = (id: string, patch: Partial<Profile>) => void;

const listeners = new Set<Listener>();

/** Cada `useAuthProfile` guarda o próprio perfil: quem grava avisa todas as telas montadas. */
export function onProfileChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const publishProfile = (id: string, patch: Partial<Profile>): void =>
  listeners.forEach((listener) => listener(id, patch));
