import { describe, expect, it } from 'vitest';
import { safeTz, syncWindow, zonedMidnight, zonedTime } from '../../../supabase/functions/_shared/googleTime';

describe('safeTz', () => {
  it('aceita fuso válido e troca o inválido ou vazio pelo padrão', () => {
    expect(safeTz('America/New_York')).toBe('America/New_York');
    expect(safeTz('Marte/Olympus')).toBe('America/Sao_Paulo');
    expect(safeTz(null)).toBe('America/Sao_Paulo');
    expect(safeTz('')).toBe('America/Sao_Paulo');
  });
});

describe('zonedTime', () => {
  it('São Paulo é UTC-3 o ano todo (sem horário de verão)', () => {
    expect(zonedTime({ y: 2026, m: 12, d: 10, h: 7, tz: 'America/Sao_Paulo' }).toISOString()).toBe(
      '2026-12-10T10:00:00.000Z',
    );
    expect(zonedMidnight('2026-12-10', 'America/Sao_Paulo').toISOString()).toBe('2026-12-10T03:00:00.000Z');
  });
  it('respeita o horário de verão de outro fuso', () => {
    expect(zonedMidnight('2026-07-01', 'America/New_York').toISOString()).toBe('2026-07-01T04:00:00.000Z');
    expect(zonedMidnight('2026-12-01', 'America/New_York').toISOString()).toBe('2026-12-01T05:00:00.000Z');
  });
  it('fuso a leste de UTC', () => {
    expect(zonedMidnight('2026-12-10', 'Asia/Tokyo').toISOString()).toBe('2026-12-09T15:00:00.000Z');
  });
});

describe('syncWindow', () => {
  it('começa no mês anterior (no fuso) e termina em +4 meses', () => {
    const w = syncWindow(new Date('2026-12-08T12:00:00Z'));
    expect(w.from.toISOString()).toBe('2026-11-01T03:00:00.000Z');
    expect(w.to.toISOString()).toBe('2027-04-08T12:00:00.000Z');
  });
  it('em janeiro volta para dezembro do ano anterior', () => {
    expect(syncWindow(new Date('2027-01-15T12:00:00Z'), 'America/Sao_Paulo').from.toISOString()).toBe(
      '2026-12-01T03:00:00.000Z',
    );
  });
  it('1º dia do mês às 01h UTC ainda é o mês anterior em São Paulo', () => {
    // 2026-12-01T01:00Z = 30/11 22h em SP → mês de referência novembro → começa em 1º de outubro
    expect(syncWindow(new Date('2026-12-01T01:00:00Z')).from.toISOString()).toBe('2026-10-01T03:00:00.000Z');
  });
});
