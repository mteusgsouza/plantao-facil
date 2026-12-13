import type { PushSupport } from './push';

export interface PushOfferInput {
  support: PushSupport;
  permission: NotificationPermission | 'unsupported';
  subscribed: boolean;
  /** A chave pública VAPID está configurada neste build. */
  hasKey: boolean;
  /** A pessoa tocou em "Agora não" ou desligou os avisos neste aparelho (N-08). */
  dismissed: boolean;
}

/**
 * Oferecer o aviso "Ativar avisos" (N-08)? Só quando o aparelho pode receber push, ainda não está inscrito, o navegador
 * não bloqueou e a pessoa não disse não. Nunca pede a permissão sozinho: o pedido sai do toque no botão.
 */
export function shouldOfferPush({ support, permission, subscribed, hasKey, dismissed }: PushOfferInput): boolean {
  if (dismissed || !hasKey || subscribed) return false;
  return support === 'ready' && (permission === 'default' || permission === 'granted');
}
