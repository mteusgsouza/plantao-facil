import { describe, expect, it } from 'vitest';
import {
  diffImport,
  mapGoogleEvent,
  type ExistingRow,
  type ImportRow,
} from '../../../supabase/functions/_shared/googleImport';

const timed = {
  id: 'e1',
  summary: ' Consulta ',
  start: { dateTime: '2026-12-10T10:00:00-03:00' },
  end: { dateTime: '2026-12-10T11:00:00-03:00' },
  updated: '2026-12-01T00:00:00Z',
};

describe('mapGoogleEvent', () => {
  it('evento com horário: título sem espaços, horário em UTC e origem', () => {
    expect(mapGoogleEvent(timed)).toEqual({
      external_id: 'e1',
      title: 'Consulta',
      starts_at: '2026-12-10T13:00:00.000Z',
      ends_at: '2026-12-10T14:00:00.000Z',
      all_day: false,
      external_updated_at: '2026-12-01T00:00:00.000Z',
    });
  });
  it('dia inteiro: do início do dia até 23:59 do último (fim do Google é exclusivo), no fuso do usuário', () => {
    const r = mapGoogleEvent({
      id: 'e2',
      summary: 'Curso',
      start: { date: '2026-12-10' },
      end: { date: '2026-12-12' },
    });
    expect(r?.all_day).toBe(true);
    expect(r?.starts_at).toBe('2026-12-10T03:00:00.000Z');
    expect(r?.ends_at).toBe('2026-12-12T02:59:00.000Z');
    expect(r?.external_updated_at).toBeNull();
  });
  it('dia inteiro sem fim ou com fim inválido ocupa só aquele dia', () => {
    const r = mapGoogleEvent({ id: 'e3', start: { date: '2026-12-10' }, end: { date: '2026-12-10' } });
    expect(r?.ends_at).toBe('2026-12-11T02:59:00.000Z');
    expect(mapGoogleEvent({ id: 'e4', start: { date: '2026-12-10' } })?.ends_at).toBe('2026-12-11T02:59:00.000Z');
  });
  it('sem título vira "(Sem título)"; título longo é cortado em 120', () => {
    expect(mapGoogleEvent({ ...timed, summary: undefined })?.title).toBe('(Sem título)');
    expect(mapGoogleEvent({ ...timed, summary: 'x'.repeat(300) })?.title).toHaveLength(120);
  });
  it('fim igual ou antes do início ganha 1 minuto', () => {
    const r = mapGoogleEvent({ ...timed, end: timed.start });
    expect(new Date(r!.ends_at).getTime() - new Date(r!.starts_at).getTime()).toBe(60_000);
  });
  it('ignora cancelado, local de trabalho, sem id, sem horário e datas inválidas', () => {
    expect(mapGoogleEvent({ ...timed, status: 'cancelled' })).toBeNull();
    expect(mapGoogleEvent({ ...timed, eventType: 'workingLocation' })).toBeNull();
    expect(mapGoogleEvent({ ...timed, id: undefined })).toBeNull();
    expect(mapGoogleEvent({ id: 'x' })).toBeNull();
    expect(mapGoogleEvent({ id: 'x', start: { dateTime: 'lixo' }, end: { dateTime: 'lixo' } })).toBeNull();
    expect(mapGoogleEvent({ ...timed, updated: 'lixo' })?.external_updated_at).toBeNull();
  });
});

describe('diffImport', () => {
  const row = (id: string, over: Partial<ImportRow> = {}): ImportRow => ({
    external_id: id,
    title: id,
    starts_at: '2026-12-10T13:00:00.000Z',
    ends_at: '2026-12-10T14:00:00.000Z',
    all_day: false,
    external_updated_at: null,
    ...over,
  });
  const existing = (id: string, over: Partial<ExistingRow> = {}): ExistingRow => ({
    ...row(id),
    id: `db-${id}`,
    ...over,
  });
  const from = new Date('2026-11-01T03:00:00Z');

  it('insere os novos, atualiza os mudados e não toca nos iguais', () => {
    const plan = diffImport({
      remote: [row('a'), row('b', { title: 'novo' }), row('c')],
      existing: [existing('b'), existing('c', { starts_at: '2026-12-10T13:00:00+00:00' })],
      complete: true,
      windowFrom: from,
    });
    expect(plan.insert.map((r) => r.external_id)).toEqual(['a']);
    expect(plan.update.map((r) => r.external_id)).toEqual(['b']);
    expect(plan.removeIds).toEqual([]);
  });
  it('remove o que sumiu do Google, mas só se a listagem veio completa', () => {
    const args = { remote: [row('a')], existing: [existing('a'), existing('z')], windowFrom: from };
    expect(diffImport({ ...args, complete: true }).removeIds).toEqual(['db-z']);
    expect(diffImport({ ...args, complete: false }).removeIds).toEqual([]);
  });
  it('importado que saiu da janela (terminou antes do início) é removido mesmo com listagem incompleta', () => {
    const old = existing('old', { starts_at: '2026-09-01T10:00:00Z', ends_at: '2026-09-01T11:00:00Z' });
    expect(diffImport({ remote: [row('old')], existing: [old], complete: false, windowFrom: from }).removeIds).toEqual([
      'db-old',
    ]);
  });
  it('id repetido na listagem vale uma vez', () => {
    const plan = diffImport({ remote: [row('a'), row('a')], existing: [], complete: true, windowFrom: from });
    expect(plan.insert).toHaveLength(1);
  });
});
