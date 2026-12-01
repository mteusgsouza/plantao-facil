'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { CalendarPlus, Info } from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  OptionCard, PatternPicker, resolvePattern, StartPicker, type PatternValue, type StartKind,
} from '@/components/views/onboarding/PatternPicker';
import { computePreview, SchedulePreview } from '@/components/views/onboarding/SchedulePreview';
import { useMockStore } from '@/lib/mock/store';
import { groupsForUser } from '@/lib/mock/selectors';

const num = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold">
        <span className="num flex size-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function NovaEscalaPage() {
  const { state, hydrated, now, currentUserId, activeGroupId, setActiveGroupId, createPattern } = useMockStore();
  const router = useRouter();
  const groups = useMemo(() => groupsForUser(state, currentUserId), [state, currentUserId]);

  const [groupId, setGroupId] = useState<string | null>(null);
  const [pat, setPat] = useState<PatternValue>({ preset: '12x36', customWork: 12, customRest: 36 });
  const [startKind, setStartKind] = useState<StartKind>('day');
  const [otherTime, setOtherTime] = useState('08:00');
  const [date, setDate] = useState('2026-12-02');

  const group = groups.find((g) => g.id === (groupId ?? activeGroupId)) ?? groups[0];
  const { dutyHours, cycleHours, label } = resolvePattern(pat);
  const time = startKind === 'day' ? group?.dayStart : startKind === 'night' ? group?.nightStart : otherTime;
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{2}:\d{2}$/.test(time ?? '');
  const anchor = useMemo(() => {
    if (!validDate || !time) return null;
    const [y, m, d] = date.split('-').map(Number);
    const [hh, mm] = time.split(':').map(Number);
    return new Date(y!, m! - 1, d, hh, mm);
  }, [date, time, validDate]);
  const validPattern = dutyHours > 0 && cycleHours >= dutyHours && cycleHours <= 480;
  const ready = !!group && !!anchor && validPattern;

  const preview = useMemo(
    () => (ready && group && anchor ? computePreview(state, currentUserId, group, anchor, dutyHours, cycleHours, now) : null),
    [ready, group, anchor, state, currentUserId, dutyHours, cycleHours, now],
  );

  const perMonth = (30 * 24) / cycleHours;
  const hoursPerMonth = perMonth * dutyHours;
  const replaces = !!group && state.patterns.some((p) => p.userId === currentUserId && p.groupId === group.id && p.active);

  if (!hydrated) {
    return (
      <main className="mx-auto w-full max-w-5xl p-4">
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
        <div className="mt-6 h-64 animate-pulse rounded-xl bg-muted" />
      </main>
    );
  }
  if (groups.length === 0) {
    return (
      <main className="mx-auto w-full max-w-md p-4">
        <PageHeader title="Nova escala" back="/calendario" />
        <EmptyState icon={CalendarPlus} title="Você ainda não está em um grupo" description="Entre em um grupo para cadastrar sua escala."
          action={<Button onClick={() => router.push('/onboarding')}>Entrar em um grupo</Button>} />
      </main>
    );
  }

  const save = () => {
    if (!ready || !group || !anchor) return;
    createPattern({ groupId: group.id, anchorStart: anchor.toISOString(), dutyHours, cycleHours, label });
    setActiveGroupId(group.id);
    toast.success(`Escala ${label} salva em ${group.name}`, { description: 'Seus plantões já aparecem no calendário.' });
    router.push('/calendario');
  };

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-4">
      <PageHeader title="Cadastrar minha escala" subtitle="Escolha o padrão e veja como fica antes de salvar." back="/calendario" />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <div className="space-y-7">
          <Section n={1} title="Grupo">
            <div role="radiogroup" aria-label="Grupo" className="grid grid-cols-2 gap-2">
              {groups.map((g) => (
                <OptionCard key={g.id} selected={group?.id === g.id} onSelect={() => setGroupId(g.id)}>
                  <span className="font-semibold">{g.name}</span>
                  <span className="num text-xs text-muted-foreground">{g.dayStart}/{g.nightStart}</span>
                </OptionCard>
              ))}
            </div>
          </Section>

          <Section n={2} title="Padrão">
            <PatternPicker value={pat} onChange={setPat} />
            {!validPattern ? <p className="text-sm text-critical-fg">Informe horas de trabalho e folga válidas.</p> : null}
          </Section>

          <Section n={3} title="Primeiro plantão">
            <StartPicker kind={startKind} onKind={setStartKind} other={otherTime} onOther={setOtherTime}
              dayStart={group?.dayStart ?? '07:00'} nightStart={group?.nightStart ?? '19:00'} />
            <div className="space-y-1.5">
              <Label htmlFor="first-date">Data do primeiro plantão</Label>
              <Input id="first-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="num h-11 max-w-48" />
              {!validDate ? <p className="text-sm text-critical-fg">Escolha uma data válida.</p> : null}
            </div>
          </Section>
        </div>

        <div className="space-y-4">
          <h2 className="font-display text-base font-semibold">Pré-visualização</h2>
          {preview ? (
            <SchedulePreview preview={preview} now={now} anchor={anchor!} />
          ) : (
            <EmptyState icon={CalendarPlus} title="Complete os dados" description="A pré-visualização aparece assim que o padrão e a data estiverem válidos." />
          )}
          {replaces ? (
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              Salvar substitui sua escala atual em {group?.name}: os plantões futuros dela são trocados pelos novos.
            </p>
          ) : null}
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex w-full max-w-5xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="num truncate text-sm font-semibold">
              {ready ? `≈ ${num(perMonth)} plantões/mês · ${num(hoursPerMonth)} h` : '—'}
            </p>
            <p className="num truncate text-xs text-muted-foreground">
              {ready && anchor ? `${label} · começa em ${format(anchor, 'dd/MM')} às ${time}` : 'Complete os dados'}
            </p>
          </div>
          <Button size="lg" className="h-11 px-5 text-base" disabled={!ready} onClick={save}>
            Salvar escala
          </Button>
        </div>
      </div>
    </main>
  );
}
