import { execSync } from 'node:child_process';

/** Credenciais do Supabase LOCAL (`npx supabase start`). Nunca aponta para produção: veja `assertLocal`. */
export interface LocalSupabase {
  url: string;
  publishableKey: string;
  /** Só para o setup dos testes (cria usuários no banco local). O app nunca recebe esta chave. */
  serviceKey: string;
}

const LOCAL_HOSTS = ['127.0.0.1', 'localhost', '[::1]'];

/** Aborta se a URL não for da máquina local: os testes e2e nunca podem tocar um projeto remoto. */
export function assertLocal(url: string): void {
  const host = new URL(url).hostname;
  if (!LOCAL_HOSTS.includes(host)) {
    throw new Error(`e2e só roda contra o Supabase local (127.0.0.1); recebido: ${host}`);
  }
}

interface StatusJson {
  API_URL?: string;
  PUBLISHABLE_KEY?: string;
  ANON_KEY?: string;
  SERVICE_ROLE_KEY?: string;
  SECRET_KEY?: string;
}

function readStatus(): StatusJson {
  let out: string;
  try {
    out = execSync('npx supabase status -o json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    throw new Error('Supabase local fora do ar. Rode `npx supabase start` (Docker ligado) e tente de novo.');
  }
  return JSON.parse(out.slice(out.indexOf('{'))) as StatusJson;
}

/** Lê as chaves do Supabase local (variáveis `E2E_SUPABASE_*` ou `npx supabase status`) e exporta no `process.env`. */
export function localSupabase(): LocalSupabase {
  if (!process.env.E2E_SUPABASE_URL) {
    const s = readStatus();
    process.env.E2E_SUPABASE_URL = s.API_URL ?? '';
    process.env.E2E_SUPABASE_PUBLISHABLE_KEY = s.PUBLISHABLE_KEY ?? s.ANON_KEY ?? '';
    process.env.E2E_SUPABASE_SERVICE_KEY = s.SERVICE_ROLE_KEY ?? s.SECRET_KEY ?? '';
  }
  const url = process.env.E2E_SUPABASE_URL ?? '';
  const publishableKey = process.env.E2E_SUPABASE_PUBLISHABLE_KEY ?? '';
  const serviceKey = process.env.E2E_SUPABASE_SERVICE_KEY ?? '';
  if (!url || !publishableKey || !serviceKey) throw new Error('Não consegui ler as chaves do Supabase local.');
  assertLocal(url);
  return { url, publishableKey, serviceKey };
}
