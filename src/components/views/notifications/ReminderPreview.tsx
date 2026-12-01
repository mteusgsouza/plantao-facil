'use client';

import { BellRing, Moon, Sun } from 'lucide-react';
import { useMemo, type ComponentProps } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { formatDayShort, formatHour } from '@/lib/format';
import { shiftsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { computeShiftReminder, DEFAULT_TZ } from '@/lib/notifications/computeSendAt';
import { cn } from '@/lib/utils';
import { ReminderTimeline } from './ReminderTimeline';
import { hm } from './prefs-utils';

export type ReminderPreviewProps = Omit<ComponentProps<'section'>, 'children'>;

function useReminderPreviews() {
  const { state, now, currentUserId } = useMockStore();
  const prefs = state.prefs;
  const mine = useMemo(
    () =>
      shiftsForUser(state, currentUserId, {
        from: new Date(now.getTime() - 3 * 86_400_000),
        to: new Date(now.getTime() + 60 * 86_400_000),
      }),
    [state, currentUserId, now],
  );
  const previews = useMemo(
    () =>
      mine
        .filter(
          (s) => (s.status === 'scheduled' || s.status === 'swapped') && new Date(s.startsAt).getTime() > now.getTime(),
        )
        .slice(0, 3)
        .map((s) => ({ shift: s, at: computeShiftReminder(s, prefs, mine, { tz: DEFAULT_TZ, now }) })),
    [mine, prefs, now],
  );
  return { prefs, mine, previews };
}

function testNotification() {
  toast('Plantão amanhã às 07h', {
    description: 'UTI Adulto · diurno 07h–19h. Toque para ver os detalhes.',
    icon: <BellRing className="size-4" />,
  });
}

/** Prévia de quando os próximos plantões avisariam, com linha do tempo do primeiro. */
export function ReminderPreview({ className, ...props }: ReminderPreviewProps) {
  const { prefs, mine, previews } = useReminderPreviews();
  const first = previews.find((p) => p.at);

  return (
    <section
      data-slot="reminder-preview"
      aria-live="polite"
      {...props}
      className={cn('rounded-xl border bg-card p-4', className)}
    >
      <h2 className="font-display text-base font-semibold">Prévia</h2>
      {previews.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Você não tem plantões próximos para simular.</p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {previews.map(({ shift, at }) => {
            const Icon = shift.period === 'day' ? Sun : Moon;
            return (
              <li key={shift.id} className="flex items-start gap-2 text-sm">
                <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="num">
                  Plantão {formatDayShort(shift.startsAt)} {formatHour(shift.startsAt)}{' '}
                  {at ? (
                    <>
                      → aviso{' '}
                      <b>
                        {formatDayShort(at)} às {hm(at)}
                      </b>
                    </>
                  ) : (
                    <span className="text-muted-foreground">
                      → sem aviso (
                      {(shift.period === 'day' ? prefs.dayShiftReminder : prefs.nightShiftReminder) === 'off'
                        ? 'desligado'
                        : 'sem horário possível'}
                      )
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {first?.at ? <ReminderTimeline shift={first.shift} remindAt={first.at} prefs={prefs} shifts={mine} /> : null}
      <Button variant="outline" className="mt-4 h-11" onClick={testNotification}>
        <BellRing /> Testar notificação
      </Button>
    </section>
  );
}
