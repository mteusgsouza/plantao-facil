'use client';

import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export interface AvatarPreviewDialogProps extends Omit<ComponentProps<typeof DialogContent>, 'children'> {
  /** Foto já cortada; `null` = fechado. */
  src: string | null;
  busy?: boolean;
  onConfirm: () => void;
  onPickAnother: () => void;
  onClose: () => void;
  classNames?: Partial<Record<'root' | 'image' | 'footer', string>>;
}

/** "Sua foto": mostra como vai ficar antes de gravar. */
export function AvatarPreviewDialog({
  src,
  busy = false,
  onConfirm,
  onPickAnother,
  onClose,
  className,
  classNames,
  ...props
}: AvatarPreviewDialogProps) {
  return (
    <Dialog open={!!src} onOpenChange={(open) => !open && onClose()}>
      <DialogContent data-slot="avatar-preview-dialog" {...props} className={cn(classNames?.root, className)}>
        <DialogHeader>
          <DialogTitle>Sua foto</DialogTitle>
          <DialogDescription>Seus colegas de grupo veem esta foto.</DialogDescription>
        </DialogHeader>
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- prévia local (object URL): next/image não se aplica
          <img
            data-slot="avatar-preview-image"
            src={src}
            alt="Como sua foto vai ficar"
            className={cn('mx-auto size-40 rounded-full border object-cover', classNames?.image)}
          />
        ) : null}
        <DialogFooter className={classNames?.footer}>
          <Button variant="outline" className="h-11" disabled={busy} onClick={onPickAnother}>
            Escolher outra
          </Button>
          <Button className="h-11" disabled={busy} aria-busy={busy} onClick={onConfirm}>
            {busy ? 'Salvando…' : 'Usar esta foto'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
