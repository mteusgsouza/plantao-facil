/**
 * Regras puras do convite para instalar o app (A-05, A-25): o que oferecer neste aparelho e a memória de "Agora não".
 * A cola com o navegador (`beforeinstallprompt`, `appinstalled`) fica em `installPrompt.ts`.
 */
import { isIOS } from '../notifications/push';

/** `prompt` = o navegador entregou o pedido nativo (Chrome/Edge/Android); `ios` = instrução do Compartilhar; `none` = nada. */
export type InstallOffer = 'none' | 'prompt' | 'ios';

export interface InstallEnvironment {
  userAgent: string;
  /** App aberto pela Tela de Início / janela própria. */
  standalone: boolean;
  /** O navegador disparou `beforeinstallprompt` e o pedido ainda não foi usado. */
  hasPrompt: boolean;
  /** `appinstalled` disparou nesta visita. */
  installed: boolean;
}

/** Já instalado não recebe convite; o pedido nativo vale mais que a instrução manual do iPhone. */
export function installOffer(env: InstallEnvironment): InstallOffer {
  if (env.standalone || env.installed) return 'none';
  if (env.hasPrompt) return 'prompt';
  return isIOS(env.userAgent) ? 'ios' : 'none';
}

/** Avisos do app que a pessoa pode dispensar; cada um lembra a escolha no aparelho. */
export const PROMPT_KEYS = { install: 'mp-prompt-install-dismissed', push: 'mp-prompt-push-dismissed' } as const;
export type PromptKind = keyof typeof PROMPT_KEYS;

type ReadStorage = Pick<Storage, 'getItem'>;
type WriteStorage = Pick<Storage, 'setItem'>;

/** A pessoa já dispensou este aviso neste aparelho? Sem armazenamento (modo privado restrito), conta como não. */
export function isPromptDismissed(storage: ReadStorage | null, kind: PromptKind): boolean {
  try {
    return !!storage?.getItem(PROMPT_KEYS[kind]);
  } catch {
    return false;
  }
}

/** Guarda a dispensa (com a data, só para referência). Falha ao gravar não quebra a tela: o aviso só volta. */
export function rememberPromptDismissed(storage: WriteStorage | null, kind: PromptKind, now: Date): void {
  try {
    storage?.setItem(PROMPT_KEYS[kind], now.toISOString());
  } catch {
    // sem armazenamento o aviso reaparece na próxima visita; nada mais a fazer.
  }
}

export interface AppPromptInput {
  install: InstallOffer;
  installDismissed: boolean;
  /** Os avisos (push) podem ser oferecidos agora (`shouldOfferPush`). */
  push: boolean;
}

/** Um aviso por vez: instalar primeiro (no iPhone o push depende disso), depois ativar os avisos. */
export function pickAppPrompt({ install, installDismissed, push }: AppPromptInput): PromptKind | null {
  if (install !== 'none' && !installDismissed) return 'install';
  return push ? 'push' : null;
}
