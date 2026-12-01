/**
 * Credenciais públicas do Supabase (URL do projeto + chave publicável). Os acessos a `process.env.NEXT_PUBLIC_*`
 * precisam ser literais para o Next embutir os valores no bundle do navegador.
 *
 * A chave publicável (`sb_publishable_…`) é feita para o navegador: quem protege os dados é o RLS. A chave secreta
 * (`SUPABASE_SECRET_KEY` / service role) nunca é usada pelo app.
 */
export function supabaseEnv(): { url: string; key: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  if (!url || !key) {
    throw new Error(
      'Supabase sem configuração: defina NEXT_PUBLIC_SUPABASE_URL (ou SUPABASE_URL) e ' +
        'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY no .env.local (ver README › Supabase).',
    );
  }
  return { url, key };
}
