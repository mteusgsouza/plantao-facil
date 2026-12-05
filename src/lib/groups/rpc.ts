import { supabaseBrowser } from '../supabase/client';

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string };

export const fail = (error: { message: string } | null): { ok: false; error: string } => ({
  ok: false,
  error: error?.message ?? 'Erro desconhecido.',
});

/** Chama uma RPC do Supabase; erro do banco (mensagens em pt-BR) vira `{ ok: false }`. */
export async function callRpc<T>(fn: string, args: Record<string, unknown>): Promise<ApiResult<T>> {
  const { data, error } = await supabaseBrowser().rpc(fn, args);
  return error ? fail(error) : { ok: true, data: data as T };
}
