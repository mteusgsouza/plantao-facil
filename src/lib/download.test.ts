import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadCsv } from './download';

describe('downloadCsv', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('cria um link temporário, clica e libera a URL', () => {
    const a = { href: '', download: '', click: vi.fn(), remove: vi.fn() };
    const append = vi.fn();
    vi.stubGlobal('document', { createElement: vi.fn(() => a), body: { appendChild: append } });
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    downloadCsv('a;b', 'rel.csv');

    expect(create).toHaveBeenCalledOnce();
    expect((create.mock.calls[0]![0] as Blob).type).toBe('text/csv;charset=utf-8');
    expect(a.href).toBe('blob:x');
    expect(a.download).toBe('rel.csv');
    expect(append).toHaveBeenCalledWith(a);
    expect(a.click).toHaveBeenCalledOnce();
    expect(a.remove).toHaveBeenCalledOnce();
    expect(revoke).toHaveBeenCalledWith('blob:x');
  });
});
