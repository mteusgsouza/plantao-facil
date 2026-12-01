'use client';

import type { ComponentProps } from 'react';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { firstName } from '@/lib/format';
import type { User } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface StepProfileProps extends ComponentProps<'div'> {
  me: User | undefined;
  name: string;
  onNameChange: (v: string) => void;
}

/** Passo 1: confirma nome e foto vindos do Google. */
export function StepProfile({ me, name, onNameChange, className, ...props }: StepProfileProps) {
  return (
    <div data-slot="step-profile" {...props} className={cn('space-y-6', className)}>
      <div className="flex flex-col items-center gap-3 text-center">
        <UserAvatar user={me ? { ...me, name: name || me.name } : undefined} size="lg" className="size-20 text-2xl" />
        <h1 className="font-display text-3xl font-bold tracking-tight">Olá, {firstName(name || 'bem-vindo')}</h1>
        <p className="text-muted-foreground">Vimos seu nome e foto pelo Google. Está certo?</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="name">Como você quer ser chamado</Label>
        <Input
          id="name"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          className="h-11"
          autoComplete="name"
        />
        <p className="text-xs text-muted-foreground">{me?.email}</p>
      </div>
    </div>
  );
}
