import { fetchStart, windowEnd, windowStart, type ShownRange } from '../schedule/window';

/** Situação dos dados de um período: no app, sendo buscado no banco ou com a busca falhando. */
export type RangeStatus = 'ready' | 'loading' | 'failed';

export interface ShiftRangeDeps {
  now: () => Date;
  /** Gera os plantões de novo com o período maior (sem rede). */
  reapply: () => void;
  /** Busca o snapshot de novo desde `since()`. */
  refresh: () => Promise<void>;
}

/**
 * Período que as telas já abriram (A-12), só em memória. Para a frente, os plantões são gerados na hora, sem limite; para
 * trás da janela padrão é preciso buscar no banco (trocas, faltas e folgas antigas), um ano por vez.
 */
export function createShiftRange(d: ShiftRangeDeps) {
  let from: Date | undefined;
  let to: Date | undefined;
  const since = () => {
    const start = windowStart(d.now());
    return from && from < start ? from : start;
  };
  return {
    /** Início da busca no banco. */
    since,
    /** Último dia já aberto além da janela padrão. */
    until: () => to,
    show(range: ShownRange) {
      if (range.to > (to ?? windowEnd(d.now()))) {
        to = range.to;
        d.reapply();
      }
      const start = fetchStart(range.from, d.now());
      if (start < since()) {
        from = start;
        void d.refresh();
      }
    },
  };
}

export interface RangeStatusInput {
  /** Início do período mostrado. */
  from: Date;
  now: Date;
  /** `since` do último snapshot aplicado; ausente = nenhum. */
  loadedSince?: string;
  /** A última busca falhou. */
  failed: boolean;
  /** A primeira busca já terminou. */
  remoteReady: boolean;
}

/** Os dados do período já estão no app? Sem sessão não há o que buscar. */
export function rangeStatus({ from, now, loadedSince, failed, remoteReady }: RangeStatusInput): RangeStatus {
  const start = loadedSince ? new Date(loadedSince) : windowStart(now);
  if (from >= start) return 'ready';
  if (failed) return 'failed';
  return remoteReady && !loadedSince ? 'ready' : 'loading';
}
