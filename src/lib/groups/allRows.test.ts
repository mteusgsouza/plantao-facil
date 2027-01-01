import { describe, expect, it, vi } from 'vitest';
import { allRows, PAGE_SIZE } from './allRows';

const table = (n: number) => Array.from({ length: n }, (_, id) => ({ id }));
const pager = (rows: unknown[]) =>
  vi.fn(async (from: number, to: number) => ({ data: rows.slice(from, to + 1), error: null }));

describe('allRows', () => {
  it('uma página só quando cabe', async () => {
    const page = pager(table(3));
    expect(await allRows(page)).toEqual({ data: table(3), error: null });
    expect(page).toHaveBeenCalledOnce();
  });

  it('junta as páginas sem repetir nem pular', async () => {
    const page = pager(table(PAGE_SIZE * 2 + 5));
    expect((await allRows(page)).data).toEqual(table(PAGE_SIZE * 2 + 5));
    expect(page.mock.calls).toEqual([
      [0, PAGE_SIZE - 1],
      [PAGE_SIZE, PAGE_SIZE * 2 - 1],
      [PAGE_SIZE * 2, PAGE_SIZE * 3 - 1],
    ]);
  });

  it('erro em qualquer página vira erro (nunca lista pela metade)', async () => {
    const error = { message: 'x' };
    const page = vi.fn(async (from: number) =>
      from ? { data: null, error } : { data: table(PAGE_SIZE) as unknown[], error: null },
    );
    expect(await allRows(page)).toEqual({ data: null, error });
  });
});
