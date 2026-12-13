'use client';

import { BellRing, Download, Share } from 'lucide-react';
import type { ComponentProps } from 'react';
import { toast } from 'sonner';
import { PromptBanner } from '@/components/common/PromptBanner';
import { Button } from '@/components/ui/button';
import { useAppPrompt } from '@/lib/pwa/useAppPrompt';

export type AppPromptsProps = Omit<ComponentProps<'section'>, 'children' | 'title'>;

/**
 * Um convite por vez no topo do app (A-25, N-08): instalar (pedido nativo ou, no iPhone, o caminho do Compartilhar) e
 * depois ativar os avisos. A permissão de notificação só é pedida no toque em "Ativar avisos". "Agora não" é lembrado.
 */
export function AppPrompts(props: AppPromptsProps) {
  const { kind, offer, busy, install, enablePush, dismiss } = useAppPrompt();
  if (!kind) return null;

  const later = (
    <Button variant="ghost" className="h-11" onClick={() => dismiss(kind)}>
      Agora não
    </Button>
  );

  if (kind === 'install' && offer === 'ios') {
    return (
      <PromptBanner
        data-state="install-ios"
        icon={<Share />}
        title="Instale o Meu Plantão no iPhone"
        {...props}
        actions={
          <Button variant="outline" className="h-11" onClick={() => dismiss('install')}>
            Entendi
          </Button>
        }
      >
        No Safari, toque em <strong>Compartilhar</strong> e depois em <strong>Adicionar à Tela de Início</strong>. Assim
        ele abre como app e pode receber avisos.
      </PromptBanner>
    );
  }

  if (kind === 'install') {
    const onInstall = async () => {
      const outcome = await install();
      if (outcome === 'dismissed') dismiss('install');
    };
    return (
      <PromptBanner
        data-state="install"
        icon={<Download />}
        title="Instale o Meu Plantão"
        {...props}
        actions={
          <>
            {later}
            <Button className="h-11" onClick={onInstall}>
              Instalar
            </Button>
          </>
        }
      >
        Abre direto do ícone, em tela cheia, e recebe avisos de plantão com o app fechado.
      </PromptBanner>
    );
  }

  const onEnable = async () => {
    const r = await enablePush();
    if (r.ok) toast('Avisos ligados neste aparelho.');
    else toast.error(r.error);
  };
  return (
    <PromptBanner
      data-state="push"
      icon={<BellRing />}
      title="Ative os avisos neste aparelho"
      {...props}
      actions={
        <>
          {later}
          <Button className="h-11" disabled={busy} onClick={onEnable}>
            Ativar avisos
          </Button>
        </>
      }
    >
      Para saber do lembrete do plantão, de trocas e de extras mesmo com o app fechado. O aviso mostra só o que você já
      vê em Notificações, e dá para desligar em Mais › Notificações.
    </PromptBanner>
  );
}
