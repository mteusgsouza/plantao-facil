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

/** Link de convite de exemplo (o protótipo não gera links reais). */
const inviteLink = (group: Group) =>
  `https://escala.exemplo/convite/${group.id}-${group.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 8)}x7k2`;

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
            Quem abrir o link entra no grupo como membro. Este é um link de exemplo.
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
