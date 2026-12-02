import type { Role } from './types';

export interface EffectiveViewAsInput {
  /** Visão guardada pelo seletor "Ver como" (só existe em ambiente local). */
  saved: Role;
  /** A pessoa é gerente ativo (não `pending`) do grupo ativo. */
  isManagerOfActive: boolean;
  /** Ferramentas de desenvolvimento ligadas (ambiente local). */
  devToolsEnabled: boolean;
}

/** Local: a visão salva. Produção: a visão segue o papel da pessoa no grupo ativo. */
export function effectiveViewAs({ saved, isManagerOfActive, devToolsEnabled }: EffectiveViewAsInput): Role {
  if (devToolsEnabled) return saved;
  return isManagerOfActive ? 'manager' : 'member';
}
