'use client';

import { Copy, Link2, UserPlus } from 'lucide-react';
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
import type { Group } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface InviteDialogProps {
  group: Group;
  className?: string;
}

/** Link real de convite: abre o onboarding já com o código preenchido. */
const inviteLink = (group: Group) =>
  `${typeof window === 'undefined' ? '' : window.location.origin}/onboarding?code=${encodeURIComponent(group.inviteCode ?? group.id)}`;

export function InviteDialog({ group, className }: InviteDialogProps) {
  const link = inviteLink(group);
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      toast.success('Link copiado');
    } catch {
      toast.error('Não foi possível copiar. Selecione o link e copie manualmente.');
    }
  }
  return (
    <Dialog>
      <DialogTrigger render={<Button className={cn('h-11', className)} />}>
        <UserPlus /> Convidar
      </DialogTrigger>
      <DialogContent data-slot="invite-dialog">
        <DialogHeader>
          <DialogTitle>Convidar para {group.name}</DialogTitle>
          <DialogDescription>
            Quem abrir o link pede para entrar no grupo e você aprova depois de conferir a escala.{' '}
            {group.inviteCode ? (
              <>
                {' '}
                O código é <span className="font-medium num">{group.inviteCode}</span>.
              </>
            ) : null}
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
        <DialogFooter>
          <Button className="h-11" onClick={copy}>
            <Copy /> Copiar link
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
