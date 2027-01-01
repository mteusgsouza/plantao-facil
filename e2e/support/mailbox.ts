import { expect } from '@playwright/test';
import { assertLocal } from './localSupabase';

/** Mailpit do Supabase local (`local_smtp.port` em `supabase/config.jsonc`): nenhum e-mail sai da máquina. */
const MAILPIT = process.env.E2E_MAILPIT_URL ?? 'http://127.0.0.1:54324';

interface Message {
  ID: string;
  Subject: string;
}

async function getJson<T>(path: string): Promise<T> {
  assertLocal(MAILPIT);
  const res = await fetch(new URL(path, MAILPIT));
  if (!res.ok) throw new Error(`Mailpit respondeu ${res.status}.`);
  return (await res.json()) as T;
}

/** Espera o e-mail com esse assunto para o endereço e devolve o código de 6 números. */
export async function readEmailCode(to: string, subject: RegExp): Promise<string> {
  let id = '';
  await expect
    .poll(
      async () => {
        const query = encodeURIComponent(`to:${to}`);
        const { messages } = await getJson<{ messages: Message[] }>(`/api/v1/search?query=${query}`);
        id = messages.find((m) => subject.test(m.Subject))?.ID ?? '';
        return id;
      },
      { message: `E-mail para ${to} não chegou.` },
    )
    .not.toBe('');
  const { Text } = await getJson<{ Text: string }>(`/api/v1/message/${id}`);
  const code = /\b\d{6}\b/.exec(Text)?.[0];
  if (!code) throw new Error('E-mail sem código.');
  return code;
}
