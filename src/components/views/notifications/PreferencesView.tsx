'use client';

import { PageHeader } from '@/components/common/PageHeader';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { useMockStore } from '@/lib/mock/store';
import { GoogleCalendarCard } from './GoogleCalendarCard';
import { PushCard } from './PushCard';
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
      <PushCard className="mt-4" />
    </div>
  );
}
