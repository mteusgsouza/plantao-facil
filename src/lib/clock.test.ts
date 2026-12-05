import { afterEach, describe, expect, it, vi } from 'vitest';
import { now, nowIso, setClock, startOfMinute } from './clock';
import { SEED_NOW } from './mock/seed';

describe('clock', () => {
  afterEach(() => {
    vi.useRealTimers();
    setClock(SEED_NOW);
  });

  it('com a data fixada, now() devolve sempre essa data (em cópias)', () => {
    setClock(new Date(2027, 0, 31, 23, 30));
    const a = now();
    expect(a.getTime()).toBe(new Date(2027, 0, 31, 23, 30).getTime());
    a.setFullYear(2000);
    expect(now().getFullYear()).toBe(2027);
    expect(nowIso()).toBe(new Date(2027, 0, 31, 23, 30).toISOString());
  });

  it('setClock copia a data recebida', () => {
    const d = new Date(2026, 5, 1);
    setClock(d);
    d.setFullYear(1999);
    expect(now().getFullYear()).toBe(2026);
  });

  it('setClock(null) volta ao relógio real', () => {
    setClock(null);
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2030, 2, 10, 8, 15));
    expect(now().getTime()).toBe(new Date(2030, 2, 10, 8, 15).getTime());
    vi.setSystemTime(new Date(2030, 2, 10, 8, 20));
    expect(now().getMinutes()).toBe(20);
  });

  it('startOfMinute zera segundos e milissegundos', () => {
    const d = startOfMinute(new Date(2026, 11, 1, 9, 7, 42, 321));
    expect([d.getMinutes(), d.getSeconds(), d.getMilliseconds()]).toEqual([7, 0, 0]);
  });
});
