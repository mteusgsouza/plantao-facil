/**
 * Relógio único do app. Todo "agora" do código de produção passa por aqui (nada de `new Date()` solto), para o
 * app usar a hora real e os testes poderem fixar a data com `setClock`. Dia/hora são sempre os do fuso local;
 * o projeto roda em America/Sao_Paulo (A-06) e os helpers de `format.ts` seguem o mesmo fuso.
 */

let fixed: Date | null = null;

/** O instante atual (ou o fixado por `setClock`, nos testes). Devolve sempre uma cópia. */
export const now = (): Date => (fixed ? new Date(fixed.getTime()) : new Date());

export const nowIso = (): string => now().toISOString();

/** Fixa o relógio em `date` (testes); `null` volta ao relógio real. */
export function setClock(date: Date | null): void {
  fixed = date ? new Date(date.getTime()) : null;
}

/** Início do minuto de `d`: o relógio do store só muda de minuto em minuto. */
export const startOfMinute = (d: Date): Date => new Date(Math.floor(d.getTime() / 60_000) * 60_000);
