import { describe, expect, it } from 'vitest';
import { backoffMs, isRetryable, withRetry } from '../../../supabase/functions/_shared/googleRetry';

const res = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });
const rate = (reason: string) => res(403, { error: { errors: [{ reason }] } });

describe('isRetryable', () => {
  it('limite de taxa (403 com motivo de taxa, 429) e 5xx pedem nova tentativa', async () => {
    expect(await isRetryable(rate('rateLimitExceeded'))).toBe(true);
    expect(await isRetryable(rate('userRateLimitExceeded'))).toBe(true);
    expect(await isRetryable(res(429))).toBe(true);
    expect(await isRetryable(res(503))).toBe(true);
  });

  it('403 de permissão, 404, 409 e sucesso não repetem; corpo inválido também não', async () => {
    expect(await isRetryable(rate('forbidden'))).toBe(false);
    expect(await isRetryable(res(404))).toBe(false);
    expect(await isRetryable(res(409))).toBe(false);
    expect(await isRetryable(res(200))).toBe(false);
    expect(await isRetryable(new Response('not json', { status: 403 }))).toBe(false);
  });

  it('não consome o corpo da resposta original', async () => {
    const r = rate('rateLimitExceeded');
    await isRetryable(r);
    expect(await r.json()).toEqual({ error: { errors: [{ reason: 'rateLimitExceeded' }] } });
  });
});

describe('backoffMs', () => {
  it('dobra a cada tentativa, com até 30% de variação', () => {
    expect(backoffMs(0, () => 0)).toBe(1000);
    expect(backoffMs(1, () => 0)).toBe(2000);
    expect(backoffMs(2, () => 1)).toBe(5200);
    expect(backoffMs(0)).toBeGreaterThanOrEqual(1000);
  });
});

describe('withRetry', () => {
  const noSleep = { sleep: async () => {}, random: () => 0 };

  it('repete o limite de taxa até dar certo, esperando 1 s, 2 s…', async () => {
    const queue = [rate('rateLimitExceeded'), res(429), res(200, { ok: true })];
    const waits: number[] = [];
    const f = withRetry(async () => queue.shift()!, { sleep: async (ms) => void waits.push(ms), random: () => 0 });
    const r = await f('https://x', { method: 'POST' });
    expect(r.status).toBe(200);
    expect(waits).toEqual([1000, 2000]);
  });

  it('desiste depois de `retries` e devolve a última resposta', async () => {
    let calls = 0;
    const f = withRetry(async () => (calls++, res(503)), { ...noSleep, retries: 2 });
    expect((await f('https://x')).status).toBe(503);
    expect(calls).toBe(3);
  });

  it('erro de rede repete e, no fim, é lançado', async () => {
    let calls = 0;
    const flaky = withRetry(async () => {
      calls++;
      if (calls === 1) throw new TypeError('rede');
      return res(200);
    }, noSleep);
    expect((await flaky('https://x')).status).toBe(200);

    const down = withRetry(async () => Promise.reject(new TypeError('rede')), { ...noSleep, retries: 1 });
    await expect(down('https://x')).rejects.toThrow('rede');
  });

  it('resposta que não é de taxa volta na hora, sem esperar', async () => {
    const waits: number[] = [];
    const f = withRetry(async () => res(404), { sleep: async (ms) => void waits.push(ms) });
    expect((await f('https://x')).status).toBe(404);
    expect(waits).toEqual([]);
  });

  it('usa setTimeout quando nenhuma espera é injetada', async () => {
    const queue = [res(500), res(200)];
    const f = withRetry(async () => queue.shift()!, { random: () => 0, retries: 1 });
    const started = Date.now();
    expect((await f('https://x')).status).toBe(200);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  }, 5000);
});
