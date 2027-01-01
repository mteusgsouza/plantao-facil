import { describe, expect, it } from 'vitest';
import { fetchStart, generationWindow, windowStart } from './window';

const ymd = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()];

describe('windowStart', () => {
  it('é o começo do mês anterior', () => {
    expect(ymd(windowStart(new Date(2026, 11, 5, 9)))).toEqual([2026, 11, 1]);
    expect(ymd(windowStart(new Date(2026, 5, 30, 23, 59)))).toEqual([2026, 5, 1]);
  });

  it('vira o ano em janeiro', () => {
    expect(ymd(windowStart(new Date(2027, 0, 1, 0, 0)))).toEqual([2026, 12, 1]);
  });

  it('em março (mês curto antes) ainda cai no dia 1 de fevereiro', () => {
    expect(ymd(windowStart(new Date(2027, 2, 31)))).toEqual([2027, 2, 1]);
  });
});

describe('generationWindow', () => {
  it('termina em hoje + 4 meses quando a âncora é antiga ou recente', () => {
    const now = new Date(2026, 11, 5, 9);
    const old = generationWindow(new Date(2026, 8, 1, 7).toISOString(), now);
    expect(ymd(old.from)).toEqual([2026, 11, 1]);
    expect(ymd(old.to)).toEqual([2027, 4, 5]);
  });

  it('usa âncora + 4 meses quando a âncora está no futuro distante', () => {
    const now = new Date(2026, 11, 5, 9);
    const w = generationWindow(new Date(2027, 2, 10, 7).toISOString(), now);
    expect(ymd(w.to)).toEqual([2027, 7, 10]);
  });

  it('virada de ano: hoje 31/12 vai até 30/04 e começa em 01/11', () => {
    const w = generationWindow(new Date(2026, 11, 31, 7).toISOString(), new Date(2026, 11, 31, 22));
    expect(ymd(w.from)).toEqual([2026, 11, 1]);
    expect(ymd(w.to)).toEqual([2027, 4, 30]);
  });

  it('muda com o mês de hoje (sem datas fixas)', () => {
    const anchor = new Date(2030, 0, 1).toISOString();
    expect(ymd(generationWindow(anchor, new Date(2031, 0, 15)).from)).toEqual([2030, 12, 1]);
    expect(ymd(generationWindow(anchor, new Date(2030, 6, 15)).from)).toEqual([2030, 6, 1]);
  });
});

describe('generationWindow com período aberto na tela', () => {
  const now = new Date(2027, 6, 15, 9);
  const anchor = new Date(2026, 0, 1, 7).toISOString();

  it('cresce para os dois lados', () => {
    const shown = { from: new Date(2026, 11, 25), to: new Date(2029, 1, 1) };
    expect(generationWindow(anchor, now, shown)).toEqual(shown);
  });

  it('nunca encolhe a janela padrão', () => {
    const shown = { from: new Date(2027, 7, 1), to: new Date(2027, 8, 1) };
    expect(generationWindow(anchor, now, shown)).toEqual(generationWindow(anchor, now));
  });
});

describe('fetchStart', () => {
  const now = new Date(2027, 6, 15, 9);

  it('dentro da janela padrão é o começo dela', () => {
    expect(ymd(fetchStart(new Date(2027, 5, 1), now))).toEqual([2027, 6, 1]);
    expect(ymd(fetchStart(new Date(2030, 0, 1), now))).toEqual([2027, 6, 1]);
  });

  it('antes dela é o ano inteiro, com os dias de dezembro que a grade de janeiro mostra', () => {
    expect(ymd(fetchStart(new Date(2027, 4, 1), now))).toEqual([2026, 12, 25]);
    expect(ymd(fetchStart(new Date(2026, 11, 28), now))).toEqual([2026, 12, 25]);
    expect(ymd(fetchStart(new Date(2026, 11, 24), now))).toEqual([2025, 12, 25]);
  });
});
