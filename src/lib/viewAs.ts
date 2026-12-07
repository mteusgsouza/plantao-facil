import type { Role } from './types';

/** A visão segue o papel da pessoa no grupo ativo: gerente ativo (não `pending`) vê como gerente; os demais, como membro. */
export function effectiveViewAs(isManagerOfActive: boolean): Role {
  return isManagerOfActive ? 'manager' : 'member';
}
