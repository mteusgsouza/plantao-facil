'use client';

import type { ComponentProps } from 'react';
import { Camera } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** A própria foto como botão, com o selo de câmera. */
export function AvatarPhotoButton({ className, children, ...props }: ComponentProps<'button'>) {
  return (
    <button
      type="button"
      data-slot="avatar-picker-photo"
      aria-label="Escolher foto de perfil"
      {...props}
      className={cn(
        'relative shrink-0 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
        className,
      )}
    >
      {children}
      <span
        aria-hidden
        className="absolute -right-0.5 -bottom-0.5 flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground ring-2 ring-background"
      >
        <Camera className="size-4" />
      </span>
    </button>
  );
}

export interface AvatarActionsProps extends ComponentProps<'div'> {
  hasPhoto: boolean;
  /** Só a foto enviada pela pessoa pode ser removida. */
  removable: boolean;
  busy: boolean;
  onPick: () => void;
  onRemove: () => void;
}

const ACTION = 'h-11 px-2';

export function AvatarActions({
  hasPhoto,
  removable,
  busy,
  onPick,
  onRemove,
  className,
  ...props
}: AvatarActionsProps) {
  return (
    <div data-slot="avatar-picker-actions" {...props} className={cn('flex flex-wrap gap-x-2', className)}>
      <Button variant="link" className={ACTION} disabled={busy} onClick={onPick}>
        {hasPhoto ? 'Trocar foto' : 'Colocar foto'}
      </Button>
      {removable ? (
        <Button variant="link" className={cn(ACTION, 'text-muted-foreground')} disabled={busy} onClick={onRemove}>
          Remover foto
        </Button>
      ) : null}
    </div>
  );
}
