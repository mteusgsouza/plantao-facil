'use client';

import { Smartphone } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { useMockStore } from '@/lib/mock/store';
import { GoogleCalendarCard } from './GoogleCalendarCard';
import { QuietHoursCard } from './QuietHoursCard';
import { ReminderPreview } from './ReminderPreview';

export function PreferencesView() {
  const { hydrated, state, updatePrefs } = useMockStore();
  if (!hydrated) return <PageSkeleton />;

  return (
    <div>
      <PageHeader title="Preferências" subtitle="Quando e como avisar você" back="/notificacoes" />
      <QuietHoursCard prefs={state.prefs} onPatch={updatePrefs} />
      <GoogleCalendarCard className="mt-4" prefs={state.prefs} onPatch={updatePrefs} />
      <ReminderPreview className="mt-4" />
      <p className="mt-4 flex items-start gap-2 rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
        <Smartphone className="mt-0.5 size-4 shrink-0" aria-hidden />
        Para receber avisos no iPhone, adicione o app à Tela de Início.
      </p>
    </div>
  );
}
