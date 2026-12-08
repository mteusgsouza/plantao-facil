'use client';

import { Copy, Link2, Share2, UserPlus } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { inviteLink, inviteShareText } from '@/lib/invite';
import type { Group } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface InviteDialogProps {
  group: Group;
  /** Quem convida é gerente do grupo (ele mesmo aprova a entrada). */
  manager?: boolean;
  /** Texto do botão que abre o convite. */
  label?: string;
  className?: string;
}

const noop = () => () => {};
/** O navegador tem a folha de compartilhar do sistema (WhatsApp, SMS…)? Falso no servidor. */
const useCanShare = () =>
  useSyncExternalStore(
    noop,
    () => typeof navigator.share === 'function',
    () => false,
  );

/**
 * Convite por link (G-08): `<origem>/onboarding?code=<código>`. Quem abre faz login com o Google, cai direto no grupo
 * (o passo de escolher grupo é pulado) e cadastra a escala; a entrada continua dependendo do gerente (G-04).
 */
export function InviteDialog({ group, manager = false, label = 'Convidar', className }: InviteDialogProps) {
  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  const link = group.inviteCode ? inviteLink(origin, group.inviteCode) : '';
  const canShare = useCanShare();
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      toast.success('Link copiado');
    } catch {
      toast.error('Não foi possível copiar. Selecione o link e copie manualmente.');
    }
  }
  async function share() {
    try {
      await navigator.share({ title: `Convite: ${group.name}`, text: inviteShareText(group.name), url: link });
    } catch {
      // Cancelado pela pessoa ou sem suporte: o link continua ali para copiar.
    }
  }
  if (!group.inviteCode) return null;
  return (
    <Dialog>
      <DialogTrigger render={<Button data-slot="invite-trigger" className={cn('h-11', className)} />}>
        <UserPlus /> {label}
      </DialogTrigger>
      <DialogContent data-slot="invite-dialog">
        <DialogHeader>
          <DialogTitle>Convidar para {group.name}</DialogTitle>
          <DialogDescription>
            Quem abrir o link entra com o Google, já cai neste grupo e cadastra a escala.{' '}
            {manager ? 'Você aprova a entrada depois de conferir.' : 'O gerente do grupo aprova a entrada.'} O código é{' '}
            <span className="font-medium num">{group.inviteCode}</span>.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2">
          <Link2 className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <Input
            readOnly
            value={link}
            aria-label="Link de convite"
            className="h-11 num"
            onFocus={(e) => e.currentTarget.select()}
          />
        </div>
        <DialogFooter className="flex-col gap-2 sm:flex-row">
          {canShare ? (
            <Button className="h-11" onClick={share}>
              <Share2 /> Enviar convite
            </Button>
          ) : null}
          <Button variant={canShare ? 'outline' : 'default'} className="h-11" onClick={copy}>
            <Copy /> Copiar link
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
