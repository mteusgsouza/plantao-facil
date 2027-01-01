import { describe, expect, it, vi } from 'vitest';
import { createShiftRange, rangeStatus } from './shiftRange';

const NOW = new Date(2027, 6, 15, 9); // janela padrão: 01/06/2027 a 15/11/2027
const day = (y: number, m: number, d: number) => new Date(y, m - 1, d);

function setup() {
  const reapply = vi.fn();
  const refresh = vi.fn(async () => {});
  return { range: createShiftRange({ now: () => NOW, reapply, refresh }), reapply, refresh };
}

describe('createShiftRange', () => {
  it('período dentro da janela padrão não gera nem busca nada', () => {
    const { range, reapply, refresh } = setup();
    range.show({ from: day(2027, 6, 1), to: day(2027, 11, 1) });
    expect(reapply).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
    expect(range.since()).toEqual(day(2027, 6, 1));
    expect(range.until()).toBeUndefined();
  });

  it('para a frente gera na hora, sem rede, e nunca encolhe', () => {
    const { range, reapply, refresh } = setup();
    range.show({ from: day(2029, 1, 1), to: day(2029, 2, 1) });
    range.show({ from: day(2028, 1, 1), to: day(2028, 2, 1) });
    expect(reapply).toHaveBeenCalledOnce();
    expect(refresh).not.toHaveBeenCalled();
    expect(range.until()).toEqual(day(2029, 2, 1));
  });

  it('para trás busca o ano inteiro uma vez só', () => {
    const { range, refresh } = setup();
    range.show({ from: day(2027, 5, 1), to: day(2027, 6, 1) });
    range.show({ from: day(2027, 2, 1), to: day(2027, 3, 1) });
    range.show({ from: day(2026, 12, 28), to: day(2027, 2, 1) }); // grade de janeiro
    expect(refresh).toHaveBeenCalledOnce();
    expect(range.since()).toEqual(day(2026, 12, 25));
    range.show({ from: day(2026, 11, 30), to: day(2027, 1, 1) });
    expect(refresh).toHaveBeenCalledTimes(2);
    expect(range.since()).toEqual(day(2025, 12, 25));
  });
});

describe('rangeStatus', () => {
  const base = { from: day(2027, 2, 1), now: NOW, failed: false, remoteReady: true };
  const loadedSince = day(2027, 6, 1).toISOString();

  it('já buscado (ou na janela padrão) é ready, mesmo sem rede', () => {
    expect(rangeStatus({ ...base, from: day(2027, 6, 1), loadedSince, failed: true })).toBe('ready');
    expect(rangeStatus({ ...base, loadedSince: day(2026, 12, 25).toISOString() })).toBe('ready');
    expect(rangeStatus({ ...base, from: day(2030, 1, 1) })).toBe('ready');
  });

  it('antes do que foi buscado: loading, ou failed se a busca falhou', () => {
    expect(rangeStatus({ ...base, loadedSince })).toBe('loading');
    expect(rangeStatus({ ...base, loadedSince, failed: true })).toBe('failed');
    expect(rangeStatus({ ...base, remoteReady: false })).toBe('loading');
  });

  it('sem sessão não há o que buscar', () => {
    expect(rangeStatus(base)).toBe('ready');
  });
});
