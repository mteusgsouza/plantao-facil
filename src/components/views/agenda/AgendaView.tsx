'use client';

import Link from 'next/link';
import { addMonths, endOfMonth, format, startOfMonth } from 'date-fns';
import { CalendarOff, CalendarPlus, ChevronLeft, ChevronRight, Lock, Trash2, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { PageSkeleton } from '@/components/views/swaps/PageSkeleton';
import { dayLabel, shiftWhen } from '@/components/views/swaps/swap-utils';
import { formatHour, formatMonth } from '@/lib/format';
import { personalEventsForUser, shiftsForUser } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import type { PersonalEvent } from '@/lib/types';
import { TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

function GoogleMark({ className }: { className?: string }) {
  return (
    <span
      title="Importado do Google Agenda"
      aria-label="Importado do Google Agenda"
      role="img"
      className={cn('inline-flex size-5 items-center justify-center rounded-full border bg-background text-[11px] font-bold leading-none text-[#4285F4]', className)}
    >
      G
    </span>
  );
}

function eventTime(e: PersonalEvent) {
  return e.allDay ? 'Dia inteiro' : `${formatHour(e.startsAt)}–${formatHour(e.endsAt)}`;
}

function NewEventDialog({ open, onOpenChange, defaultDate }: { open: boolean; onOpenChange: (o: boolean) => void; defaultDate: string }) {
  const { state, currentUserId, addPersonalEvent } = useMockStore();
  const [title, setTitle] = useState('');
  const [allDay, setAllDay] = useState(false);
  const [date, setDate] = useState(defaultDate);
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('10:00');

  const range = (() => {
    if (!date) return null;
    const a = allDay ? new Date(`${date}T00:00:00`) : new Date(`${date}T${start}:00`);
    let b = allDay ? new Date(`${date}T23:59:00`) : new Date(`${date}T${end}:00`);
    if (!allDay && b <= a) b = new Date(b.getTime() + 24 * 3_600_000);
    return Number.isNaN(a.getTime()) || Number.isNaN(b.getTime()) ? null : { a, b };
  })();
  const clash = range
    ? shiftsForUser(state, currentUserId, range.a, range.b).filter((s) => s.status === 'scheduled' || s.status === 'swapped')
    : [];
  const valid = !!range && title.trim().length > 0;

  const save = () => {
    if (!range || !valid) return;
    addPersonalEvent({ title: title.trim(), startsAt: range.a.toISOString(), endsAt: range.b.toISOString(), allDay });
    toast.success('Compromisso salvo');
    setTitle('');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novo compromisso</DialogTitle>
          <DialogDescription>Só você vê os detalhes. O gerente vê apenas &ldquo;indisponível&rdquo;.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="ev-title">Título</Label>
            <Input id="ev-title" className="h-11" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Consulta médica" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ev-date">Data</Label>
            <Input id="ev-date" type="date" className="h-11 num" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-medium">
            Dia inteiro
            <Switch checked={allDay} onCheckedChange={setAllDay} />
          </label>
          {!allDay ? (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ev-start">Início</Label>
                <Input id="ev-start" type="time" className="h-11 num" value={start} onChange={(e) => setStart(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ev-end">Fim</Label>
                <Input id="ev-end" type="time" className="h-11 num" value={end} onChange={(e) => setEnd(e.target.value)} />
              </div>
            </div>
          ) : null}
          {clash.length ? (
            <div className="flex gap-2 rounded-lg border border-warn-border bg-warn-soft p-3 text-sm text-warn-fg">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              <div className="space-y-1">
                <p className="font-medium">Você tem plantão nesse horário. Quer pedir troca?</p>
                {clash.map((s) => (
                  <Link key={s.id} href={`/trocas/nova?shift=${s.id}`} className="block underline underline-offset-2 num">
                    Pedir troca de {shiftWhen(s)}
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="outline" className="h-11" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button className="h-11" disabled={!valid} onClick={save}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AgendaView() {
  const { state, now, currentUserId, hydrated, removePersonalEvent, updatePrefs } = useMockStore();
  const [month, setMonth] = useState(() => startOfMonth(now));
  const [open, setOpen] = useState(false);
  if (!hydrated) return <PageSkeleton />;

  const events = personalEventsForUser(state, currentUserId, startOfMonth(month), endOfMonth(month));
  const days = new Map<string, PersonalEvent[]>();
  for (const e of events) {
    const k = format(new Date(e.startsAt), 'yyyy-MM-dd');
    days.set(k, [...(days.get(k) ?? []), e]);
  }
  const today = format(now, 'yyyy-MM-dd');
  const defaultDate = format(month.getMonth() === now.getMonth() && month.getFullYear() === now.getFullYear() ? now : month, 'yyyy-MM-dd');

  return (
    <div className="pb-6">
      <PageHeader
        title="Agenda pessoal"
        back="/mais"
        action={
          <Button className="h-10" onClick={() => setOpen(true)}>
            <CalendarPlus /> <span className="hidden sm:inline">Novo compromisso</span><span className="sm:hidden">Novo</span>
          </Button>
        }
      />

      <div className={cn('mb-4 flex items-start gap-2 rounded-xl border p-3 text-sm', TONES.personal.soft)}>
        <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
        <p>Só você vê seus compromissos. O gerente vê apenas que você está indisponível.</p>
      </div>

      <div className="mb-3 flex items-center justify-between">
        <Button variant="ghost" size="icon" className="size-11" aria-label="Mês anterior" onClick={() => setMonth((m) => addMonths(m, -1))}>
          <ChevronLeft />
        </Button>
        <h2 className="font-display text-base font-bold capitalize">{formatMonth(month)}</h2>
        <Button variant="ghost" size="icon" className="size-11" aria-label="Próximo mês" onClick={() => setMonth((m) => addMonths(m, 1))}>
          <ChevronRight />
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-[1fr_20rem]">
        <div>
          {events.length === 0 ? (
            <EmptyState
              icon={CalendarOff}
              title="Nenhum compromisso neste mês"
              description="Adicione consultas, cursos ou folgas para o app evitar sugerir trocas nesses horários."
              action={<Button onClick={() => setOpen(true)}>Novo compromisso</Button>}
            />
          ) : (
            <div className="space-y-4">
              {[...days.entries()].map(([k, list]) => (
                <section key={k}>
                  <h3 className={cn('mb-1.5 text-xs font-semibold uppercase tracking-wide num', k === today ? 'text-primary' : 'text-muted-foreground')}>
                    {dayLabel(k + 'T12:00:00')}
                    {k === today ? ' · hoje' : ''}
                  </h3>
                  <ul className="space-y-2">
                    {list.map((e) => (
                      <li key={e.id} className="flex items-center gap-3 rounded-xl border bg-card p-3">
                        <span className={cn('h-10 w-1.5 shrink-0 rounded-full', TONES.personal.dot)} aria-hidden />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium">{e.title}</div>
                          <div className="text-sm text-muted-foreground num">{eventTime(e)}</div>
                        </div>
                        {e.source === 'google' ? (
                          <GoogleMark />
                        ) : (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-11"
                            aria-label={`Excluir ${e.title}`}
                            onClick={() => {
                              removePersonalEvent(e.id);
                              toast('Compromisso excluído');
                            }}
                          >
                            <Trash2 />
                          </Button>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>

        <aside className="h-fit rounded-xl border bg-card p-3">
          <div className="flex items-start gap-3">
            <GoogleMark className="mt-0.5" />
            <div className="min-w-0 flex-1">
              <div className="font-medium">Google Agenda: importar horários ocupados</div>
              <p className="mt-1 text-sm text-muted-foreground">
                Importamos só se você está ocupado ou livre, sem títulos nem detalhes dos eventos.
              </p>
            </div>
            <Switch
              aria-label="Importar horários ocupados do Google Agenda"
              checked={state.prefs.googleFreeBusyImport}
              onCheckedChange={(v) => {
                updatePrefs({ googleFreeBusyImport: v });
                toast(v ? 'Importação ativada' : 'Importação desativada');
              }}
            />
          </div>
        </aside>
      </div>

      {open ? <NewEventDialog key={defaultDate} open={open} onOpenChange={setOpen} defaultDate={defaultDate} /> : null}
    </div>
  );
}
