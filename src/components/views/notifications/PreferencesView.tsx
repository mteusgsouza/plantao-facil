'use client';

import { useMemo } from 'react';
import { format } from 'date-fns';
import { BellRing, Moon, Smartphone, Sun } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { PageSkeleton } from '@/components/views/manager/ManagerGate';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { formatDayShort, formatHour } from '@/lib/format';
import { computeShiftReminder, hhmm, partsInTz, zonedTime, DEFAULT_TZ } from '@/lib/notifications/computeSendAt';
import { shiftsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import type { NotificationPrefs, Shift } from '@/lib/types';
import { cn } from '@/lib/utils';

const DAY_OPTIONS: { value: NotificationPrefs['dayShiftReminder']; label: string }[] = [
  { value: 'eve_20h', label: 'Na véspera, 20h' },
  { value: 'eve_21h', label: 'Na véspera, 21h' },
  { value: 'same_day_05h', label: 'No dia, 05h' },
  { value: 'off', label: 'Desligado' },
];
const NIGHT_OPTIONS: { value: NotificationPrefs['nightShiftReminder']; label: string }[] = [
  { value: 'same_day_12h', label: 'No dia, 12h' },
  { value: 'same_day_15h', label: 'No dia, 15h' },
  { value: 'same_day_17h', label: 'No dia, 17h' },
  { value: 'off', label: 'Desligado' },
];

const selectCls = 'h-11 rounded-lg border bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring';
const hm = (d: Date) => format(d, 'HH:mm');

function Row({ id, title, hint, children }: { id: string; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-14 items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <Label htmlFor={id} className="text-sm font-medium">{title}</Label>
        {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
      </div>
      {children}
    </div>
  );
}

function SwitchRow({ title, hint, checked, onChange }: { title: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex min-h-14 items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{title}</p>
        {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
      </div>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={title} />
    </div>
  );
}

/** Linha do tempo de 24h: sono (faixa escura), plantões e o momento do aviso. */
function Timeline({ shift, remindAt, prefs, shifts }: { shift: Shift; remindAt: Date; prefs: NotificationPrefs; shifts: Shift[] }) {
  const H = 3_600_000;
  const winStart = new Date(Math.floor((remindAt.getTime() - 3 * H) / H) * H);
  const winEnd = winStart.getTime() + 24 * H;
  const pct = (ms: number) => ((ms - winStart.getTime()) / (winEnd - winStart.getTime())) * 100;

  const band = (s: number, e: number) => {
    const a = Math.max(s, winStart.getTime());
    const b = Math.min(e, winEnd);
    return b > a ? { left: `${pct(a)}%`, width: `${pct(b) - pct(a)}%` } : null;
  };

  const sleep = (() => {
    const out: { left: string; width: string }[] = [];
    const qs = hhmm(prefs.quietStart);
    const qe = hhmm(prefs.quietEnd);
    if (qs === qe) return out;
    const p = partsInTz(winStart, DEFAULT_TZ);
    for (let off = -1; off <= 1; off++) {
      const b = band(
        zonedTime(p.y, p.m, p.d + off, qs, DEFAULT_TZ).getTime(),
        zonedTime(p.y, p.m, p.d + off + (qs > qe ? 1 : 0), qe, DEFAULT_TZ).getTime(),
      );
      if (b) out.push(b);
    }
    return out;

  })();

  const shiftBands = shifts
    .filter((s) => s.status === 'scheduled' || s.status === 'swapped')
    .map((s) => ({ s, b: band(new Date(s.startsAt).getTime(), new Date(s.endsAt).getTime()) }))
    .filter((x) => x.b);

  const ticks = [0, 6, 12, 18, 24].map((k) => ({ k, label: hm(new Date(winStart.getTime() + k * H)) }));

  return (
    <div className="mt-3" role="img" aria-label={`Linha do tempo de 24 horas a partir de ${hm(winStart)}: aviso às ${hm(remindAt)}, plantão ${formatHour(shift.startsAt)}`}>
      <div className="relative h-14 overflow-hidden rounded-lg border bg-muted/40">
        {sleep.map((b, i) => (
          <div key={i} className="absolute inset-y-0 bg-foreground/25" style={b} title="Sono" />
        ))}
        {shiftBands.map(({ s, b }) => (
          <div
            key={s.id}
            className={cn('absolute bottom-1 top-6 rounded-md border opacity-90', s.period === 'day' ? 'tone-day' : 'tone-night')}
            style={b!}
            title={`Plantão ${formatHour(s.startsAt)}–${formatHour(s.endsAt)}`}
          />
        ))}
        <div className="absolute inset-y-0 w-0.5 bg-primary" style={{ left: `${pct(remindAt.getTime())}%` }} />
        <div
          className="num absolute top-0.5 -translate-x-1/2 rounded bg-primary px-1 text-[10px] font-semibold text-primary-foreground"
          style={{ left: `clamp(1.5rem, ${pct(remindAt.getTime())}%, calc(100% - 1.5rem))` }}
        >
          <BellRing className="mr-0.5 inline size-2.5" aria-hidden />{hm(remindAt)}
        </div>
      </div>
      <div className="num mt-1 flex justify-between text-[10px] text-muted-foreground">
        {ticks.map((t) => <span key={t.k}>{t.label}</span>)}
      </div>
      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1"><span className="size-2.5 rounded-sm bg-foreground/25" /> sono</span>
        <span className="flex items-center gap-1"><span className="size-2.5 rounded-sm bg-day" /> diurno</span>
        <span className="flex items-center gap-1"><span className="size-2.5 rounded-sm bg-night" /> noturno</span>
        <span className="flex items-center gap-1"><span className="h-2.5 w-0.5 bg-primary" /> aviso</span>
      </p>
    </div>
  );
}

export function PreferencesView() {
  const { hydrated, state, now, currentUserId, updatePrefs } = useMockStore();
  const prefs = state.prefs;

  const mine = useMemo(() => shiftsForUser(state, currentUserId, new Date(now.getTime() - 3 * 86_400_000), new Date(now.getTime() + 60 * 86_400_000)), [state, currentUserId, now]);
  const previews = useMemo(
    () =>
      mine
        .filter((s) => (s.status === 'scheduled' || s.status === 'swapped') && new Date(s.startsAt).getTime() > now.getTime())
        .slice(0, 3)
        .map((s) => ({ shift: s, at: computeShiftReminder(s, prefs, mine, DEFAULT_TZ, now) })),
    [mine, prefs, now],
  );

  if (!hydrated) return <PageSkeleton />;

  const first = previews.find((p) => p.at);

  function test() {
    toast('Plantão amanhã às 07h', {
      description: 'UTI Adulto · diurno 07h–19h. Toque para ver os detalhes.',
      icon: <BellRing className="size-4" />,
    });
  }

  return (
    <div>
      <PageHeader title="Preferências" subtitle="Quando e como avisar você" back="/notificacoes" />

      <section className="rounded-xl border bg-card px-4">
        <h2 className="font-display pt-3 text-base font-semibold">Horário de sono</h2>
        <p className="text-xs text-muted-foreground">Sem avisos nesse período, exceto urgentes se você permitir.</p>
        <div className="grid grid-cols-2 gap-3 py-3">
          <div className="space-y-1.5">
            <Label htmlFor="quiet-start">Início</Label>
            <Input id="quiet-start" type="time" className="h-11 num" value={prefs.quietStart} onChange={(e) => e.target.value && updatePrefs({ quietStart: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="quiet-end">Fim</Label>
            <Input id="quiet-end" type="time" className="h-11 num" value={prefs.quietEnd} onChange={(e) => e.target.value && updatePrefs({ quietEnd: e.target.value })} />
          </div>
        </div>
        <div className="divide-y border-t">
          <Row id="day-rem" title="Lembrete de plantão diurno" hint="Quando avisar antes do diurno">
            <select id="day-rem" className={selectCls} value={prefs.dayShiftReminder} onChange={(e) => updatePrefs({ dayShiftReminder: e.target.value as NotificationPrefs['dayShiftReminder'] })}>
              {DAY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Row>
          <Row id="night-rem" title="Lembrete de plantão noturno" hint="Quando avisar antes do noturno">
            <select id="night-rem" className={selectCls} value={prefs.nightShiftReminder} onChange={(e) => updatePrefs({ nightShiftReminder: e.target.value as NotificationPrefs['nightShiftReminder'] })}>
              {NIGHT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Row>
          <SwitchRow title="Silêncio depois do noturno" hint="Sem avisos das 07h às 14h no dia em que você sai de um noturno" checked={prefs.postNightSilence} onChange={(v) => updatePrefs({ postNightSilence: v })} />
          <SwitchRow title="Permitir urgentes" hint="Avisos urgentes (como falta de última hora) ignoram o silêncio" checked={prefs.allowUrgent} onChange={(v) => updatePrefs({ allowUrgent: v })} />
        </div>
      </section>

      <section className="mt-4 rounded-xl border bg-card px-4">
        <h2 className="font-display pt-3 text-base font-semibold">Google Agenda</h2>
        <div className="divide-y">
          <SwitchRow title="Sincronizar com o Google Agenda" hint="Seus plantões aparecem na sua agenda do Google" checked={prefs.googleCalendarSync} onChange={(v) => updatePrefs({ googleCalendarSync: v })} />
          <SwitchRow title="Importar horários ocupados" hint="Só marca você como indisponível; ninguém vê os detalhes" checked={prefs.googleFreeBusyImport} onChange={(v) => updatePrefs({ googleFreeBusyImport: v })} />
        </div>
      </section>

      <section className="mt-4 rounded-xl border bg-card p-4" aria-live="polite">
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
                    {at ? <>→ aviso <b>{formatDayShort(at)} às {hm(at)}</b></> : <span className="text-muted-foreground">→ sem aviso ({(shift.period === 'day' ? prefs.dayShiftReminder : prefs.nightShiftReminder) === 'off' ? 'desligado' : 'sem horário possível'})</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {first?.at ? <Timeline shift={first.shift} remindAt={first.at} prefs={prefs} shifts={mine} /> : null}
        <Button variant="outline" className="mt-4 h-11" onClick={test}><BellRing /> Testar notificação</Button>
      </section>

      <p className="mt-4 flex items-start gap-2 rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
        <Smartphone className="mt-0.5 size-4 shrink-0" aria-hidden />
        Para receber avisos no iPhone, adicione o app à Tela de Início.
      </p>
    </div>
  );
}
