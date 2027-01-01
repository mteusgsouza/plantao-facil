'use client';

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { toast } from 'sonner';
import { IMAGE_ERROR, REMOVE_ERROR, SAVE_ERROR } from '@/lib/auth/avatar';
import { removeMyAvatar, saveMyAvatar } from '@/lib/auth/avatarApi';
import { prepareAvatar } from '@/lib/auth/avatarImage';
import { useMockStore } from '@/lib/mock/store';
import { useBusy } from '@/lib/ui/useBusy';

/** Escolher → prévia → usar (só então grava), e remover. */
export function useAvatarPicker(currentUrl: string | null) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<{ photo: Blob; url: string } | null>(null);
  const { busy, run } = useBusy();
  const { refreshRemote } = useMockStore();

  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview.url);
  }, [preview]);

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    // Limpa para o mesmo arquivo poder ser escolhido de novo.
    input.value = '';
    if (!file) return;
    try {
      const photo = await prepareAvatar(file);
      setPreview({ photo, url: URL.createObjectURL(photo) });
    } catch {
      toast.error(IMAGE_ERROR);
    }
  };

  return {
    inputRef,
    onFile,
    busy,
    previewUrl: preview?.url ?? null,
    pick: () => inputRef.current?.click(),
    close: () => {
      if (!busy) setPreview(null);
    },
    confirm: () => {
      if (!preview) return;
      void run(async () => {
        if (!(await saveMyAvatar(preview.photo, currentUrl))) return void toast.error(SAVE_ERROR);
        setPreview(null);
        void refreshRemote();
      });
    },
    remove: () =>
      void run(async () => {
        if (!(await removeMyAvatar())) return void toast.error(REMOVE_ERROR);
        void refreshRemote();
      }),
  };
}
