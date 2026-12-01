import type { SwapKind, SwapStatus, TransferType } from '../types';
import type { Tone } from './colors';

/** Rótulo curto de cada evento da cadeia ("troca", "cobertura"...). */
export const TRANSFER_LABEL: Record<TransferType, string> = {
  swap: 'troca',
  cover: 'cobertura',
  undo: 'troca desfeita',
  return: 'devolvido',
  extra: 'extra',
  leave: 'folga',
};
export const TRANSFER_TONE: Record<TransferType | 'origin', Tone> = {
  origin: 'personal',
  swap: 'swapped',
  cover: 'swapped',
  undo: 'warn',
  return: 'ok',
  extra: 'extra',
  leave: 'off',
};

/** Título do pedido na aba Trocas, por tipo. */
export const SWAP_KIND_LABEL: Record<SwapKind, string> = {
  swap: 'Pedido de troca',
  undo: 'Pedido para desfazer troca',
  return: 'Pedido de devolução',
};

/** Título do cartão do histórico quando o pedido foi aceito ("Troca desfeita com Ana"); null = usar o padrão. */
export function acceptedTitle(kind: SwapKind, status: SwapStatus, name: string): string | null {
  if (status !== 'accepted') return null;
  if (kind === 'undo') return `Troca desfeita com ${name}`;
  if (kind === 'return') return `Plantão devolvido por ${name}`;
  return `Trocado com ${name}`;
}
