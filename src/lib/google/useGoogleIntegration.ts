'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useMockStore } from '../mock/store';
import { useAuthProfile } from '../auth/useAuthProfile';
import {
  connectGoogle,
  disconnectGoogleRemote,
  fetchGoogleIntegration,
  setGoogleOptionsRemote,
  syncGoogleNow,
} from './api';
import { googleReturnMessage, type GoogleIntegrationRow } from './integration';

export type GoogleBusy = 'connect' | 'sync' | 'options' | 'disconnect' | null;

/** Estado e ações da integração com o Google Agenda (Preferências). Mostra avisos e atualiza a agenda pessoal. */
export function useGoogleIntegration() {
  const { refreshRemote } = useMockStore();
  const { profile } = useAuthProfile();
  const [row, setRow] = useState<GoogleIntegrationRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<GoogleBusy>(null);

  const reload = useCallback(async () => {
    setRow(await fetchGoogleIntegration());
    setLoading(false);
  }, []);

  const syncNow = useCallback(async () => {
    setBusy('sync');
    const r = await syncGoogleNow();
    await Promise.all([reload(), refreshRemote()]);
    setBusy(null);
    if (!r.ok && r.error) toast.error(r.error);
    else if (r.status === 'ok') toast('Google Agenda sincronizado');
    else if (r.status === 'busy') toast('Já estamos sincronizando. Em instantes fica pronto.');
  }, [reload, refreshRemote]);

  // Volta do consentimento: `?google=conectado` → avisa, limpa a URL e sincroniza uma vez.
  useEffect(() => {
    let alive = true;
    const url = new URL(window.location.href);
    const message = googleReturnMessage(url.searchParams.get('google'));
    void fetchGoogleIntegration().then((r) => {
      if (!alive) return;
      setRow(r);
      setLoading(false);
      if (!message) return;
      url.searchParams.delete('google');
      window.history.replaceState(null, '', url.pathname + url.search);
      if (message.kind === 'error') toast.error(message.text);
      else {
        toast(message.text);
        void syncNow();
      }
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só na montagem: a URL de volta é lida uma única vez
  }, []);

  const connect = async () => {
    setBusy('connect');
    const { error } = await connectGoogle(profile?.email);
    if (error) {
      setBusy(null);
      toast.error('Não foi possível abrir o Google. Tente de novo.');
    }
  };

  const setOptions = async (opts: { exportEnabled: boolean; importEnabled: boolean }) => {
    setBusy('options');
    const r = await setGoogleOptionsRemote(opts);
    await Promise.all([reload(), refreshRemote()]);
    setBusy(null);
    if (!r.ok) return toast.error(r.error ?? 'Não foi possível salvar.');
    void syncNow();
  };

  const disconnect = async (deleteCalendar: boolean) => {
    setBusy('disconnect');
    const r = await disconnectGoogleRemote(deleteCalendar);
    await Promise.all([reload(), refreshRemote()]);
    setBusy(null);
    if (!r.ok) return toast.error(r.error ?? 'Não foi possível desconectar.');
    toast(
      deleteCalendar && !r.calendarDeleted
        ? 'Desconectado. Não deu para remover a agenda Plantões do Google: apague-a por lá.'
        : 'Google Agenda desconectado',
    );
  };

  return { row, loading, busy, connect, syncNow, setOptions, disconnect };
}
