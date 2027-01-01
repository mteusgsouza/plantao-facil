/** Limite de linhas por resposta do PostgREST (padrão do Supabase). */
export const PAGE_SIZE = 1000;

interface Page<E> {
  data: unknown[] | null;
  error: E | null;
}

/**
 * Busca todas as linhas, em páginas: acima de `PAGE_SIZE` a resposta vem cortada sem erro. A consulta precisa de ordem
 * estável (`order`) para as páginas não repetirem nem pularem linhas.
 */
export async function allRows<E>(page: (from: number, to: number) => PromiseLike<Page<E>>): Promise<Page<E>> {
  const rows: unknown[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const r = await page(from, from + PAGE_SIZE - 1);
    if (r.error) return r;
    const got = r.data ?? [];
    rows.push(...got);
    if (got.length < PAGE_SIZE) return { data: rows, error: null };
  }
}
