'use client';

import type { ComponentProps } from 'react';
import { AvatarPicker } from '@/components/common/AvatarPicker';
import { FormField } from '@/components/common/FormField';
import type { Profile } from '@/lib/auth/profile';
import { firstName } from '@/lib/format';
import type { User } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface StepProfileProps extends ComponentProps<'div'> {
  me: User | undefined;
  /** Perfil salvo: sem ele (sem sessão), a foto não pode ser trocada. */
  profile?: Profile | null;
  name: string;
  onNameChange: (v: string) => void;
  /** Veio por link de convite: nome do grupo (o passo do grupo é pulado). */
  invitedTo?: string;
  /** De onde veio o nome já salvo; `none` = conta sem nome: o campo começa vazio e é obrigatório. */
  nameSource?: 'google' | 'saved' | 'none';
}

const INTRO = {
  google: 'Vimos seu nome e foto pelo Google. Está certo?',
  saved: 'Confira seu nome. Está certo?',
  none: 'Para começar, diga seu nome. É ele que seus colegas veem.',
};

/** Passo 1: confirma o nome que veio com a conta ou pergunta o nome (conta de e-mail). */
export function StepProfile({
  me,
  profile = null,
  name,
  onNameChange,
  invitedTo,
  nameSource = 'none',
  className,
  ...props
}: StepProfileProps) {
  return (
    <div data-slot="step-profile" {...props} className={cn('space-y-6', className)}>
      <div className="flex flex-col items-center gap-3 text-center">
        <AvatarPicker user={me ? { ...me, name: name || me.name } : undefined} profile={profile} />
        <h1 className="font-display text-3xl font-bold tracking-tight">
          {name.trim() ? `Olá, ${firstName(name.trim())}` : 'Olá!'}
        </h1>
        <p className="text-muted-foreground">{INTRO[nameSource]}</p>
        {invitedTo ? (
          <p data-slot="step-profile-invite" className="rounded-xl border bg-card px-3 py-2 text-sm">
            Seu convite é para o grupo <strong className="font-semibold">{invitedTo}</strong>. Depois é só cadastrar sua
            escala.
          </p>
        ) : null}
      </div>
      <FormField
        label="Como você quer ser chamado"
        hint={me?.email}
        inputProps={{
          value: name,
          onChange: (e) => onNameChange(e.target.value),
          autoComplete: 'name',
          required: true,
          maxLength: 80,
        }}
      />
    </div>
  );
}
