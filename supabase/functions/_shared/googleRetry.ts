// Nova tentativa com espera nas chamadas ao Google (A-18). Logo depois de criar a agenda "Plantões", inserir dezenas de
// eventos em paralelo esbarra no limite de taxa do Google (403 `rateLimitExceeded`/`userRateLimitExceeded` ou 429) e
// alguns eventos falhavam na primeira sincronização. Também cobre falhas passageiras do servidor (5xx).
import type { FetchFn } from './googleApi.ts';

const RATE_REASONS = new Set(['rateLimitExceeded', 'userRateLimitExceeded']);

/** A resposta pede nova tentativa? Lê o corpo de uma cópia (a resposta original segue intacta para quem chamou). */
export async function isRetryable(res: Response): Promise<boolean> {
  if (res.status === 429 || res.status >= 500) return true;
  if (res.status !== 403) return false;
  try {
    const data = (await res.clone().json()) as { error?: { errors?: { reason?: string }[] } };
    return (data.error?.errors ?? []).some((e) => RATE_REASONS.has(e.reason ?? ''));
  } catch {
    return false;
  }
}

/** Espera antes da tentativa `n` (0, 1, 2…): 1 s, 2 s, 4 s… com até 30% de variação para não sincronizar rajadas. */
export function backoffMs(n: number, random: () => number = Math.random): number {
  const base = 1000 * 2 ** n;
  return Math.round(base * (1 + 0.3 * random()));
}

/** `fetch` que repete (até `retries` vezes) as respostas de limite de taxa ou 5xx; erro de rede também repete. */
export function withRetry(
  fetchFn: FetchFn,
  opts: { retries?: number; sleep?: (ms: number) => Promise<void>; random?: () => number } = {},
): FetchFn {
  const retries = opts.retries ?? 3;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  return async (input, init) => {
    for (let n = 0; ; n++) {
      const last = n >= retries;
      try {
        const res = await fetchFn(input, init);
        if (last || !(await isRetryable(res))) return res;
      } catch (e) {
        if (last) throw e;
      }
      await sleep(backoffMs(n, opts.random));
    }
  };
}
