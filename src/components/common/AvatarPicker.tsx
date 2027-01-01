'use client';

import type { ComponentProps } from 'react';
import { isUploadedAvatar } from '@/lib/auth/avatar';
import type { Profile } from '@/lib/auth/profile';
import { cn } from '@/lib/utils';
import { AvatarActions, AvatarPhotoButton } from './AvatarPickerParts';
import { AvatarPreviewDialog } from './AvatarPreviewDialog';
import { useAvatarPicker } from './useAvatarPicker';
import { UserAvatar, type UserAvatarProps } from './UserAvatar';

export interface AvatarPickerProps extends ComponentProps<'div'> {
  user: UserAvatarProps['user'];
  /** Perfil salvo; `null` (sem sessão) mostra só a foto. */
  profile: Profile | null;
  /** `stacked` centraliza a foto; `row` põe os `children` ao lado dela. */
  layout?: 'stacked' | 'row';
  classNames?: Partial<Record<'root' | 'photo' | 'avatar' | 'body' | 'actions', string>>;
}

/** Foto de perfil que a própria pessoa troca ou remove (A-30). `children` aparece entre a foto e os botões. */
export function AvatarPicker({
  user,
  profile,
  layout = 'stacked',
  className,
  classNames,
  children,
  ...props
}: AvatarPickerProps) {
  const url = profile?.avatar_url ?? null;
  const { inputRef, onFile, pick, close, confirm, remove, busy, previewUrl } = useAvatarPicker(url);
  const row = layout === 'row';
  const avatar = (
    <UserAvatar
      user={user}
      size="lg"
      className={cn(row ? 'size-16 text-xl' : 'size-20 text-2xl', classNames?.avatar)}
    />
  );
  return (
    <div
      data-slot="avatar-picker"
      data-layout={layout}
      {...props}
      className={cn('flex gap-3', row ? 'items-center' : 'flex-col items-center', classNames?.root, className)}
    >
      {profile ? (
        <AvatarPhotoButton disabled={busy} onClick={pick} className={classNames?.photo}>
          {avatar}
        </AvatarPhotoButton>
      ) : (
        avatar
      )}
      <div data-slot="avatar-picker-body" className={cn(row && 'min-w-0 flex-1', classNames?.body)}>
        {children}
        {profile ? (
          <AvatarActions
            hasPhoto={!!url}
            removable={isUploadedAvatar(url)}
            busy={busy}
            onPick={pick}
            onRemove={remove}
            className={cn(row ? '-ml-2' : 'justify-center', classNames?.actions)}
          />
        ) : null}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        data-slot="avatar-picker-input"
        aria-label="Arquivo da foto de perfil"
        tabIndex={-1}
        className="sr-only"
        onChange={onFile}
      />
      <AvatarPreviewDialog src={previewUrl} busy={busy} onConfirm={confirm} onPickAnother={pick} onClose={close} />
    </div>
  );
}
