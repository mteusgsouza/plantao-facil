'use client';

import { useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { addDays, format, isValid, parse, startOfMonth } from 'date-fns';
import { ChevronDown, Moon, Send, Sun, UserPlus, Zap } from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { LevelBadge, StatusBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatShiftWhen, hhmmToMinutes } from '@/lib/format';
import { freeMembersFor, groupById, monthlyStats, staffingForDay, userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import type { ExtraInviteStatus, Group, Period } from '@/lib/types';
import { periodLabel } from '@/lib/format';
import { doubleHoursLabel, previewDouble } from '@/lib/schedule/doubles';
import { PERIOD_LABEL, TONES, type Tone } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import { ManagerGate } from './ManagerGate';

const INVITE_LABEL: Record<ExtraInviteStatus, string> = { accepted: 'Aceito', pending: 'Pendente', declined: 'Recusado' };
const INVITE_TONE: Record<ExtraInviteStatus, Tone> = { accepted: 'ok', pending: 'warn', declined: 'absent' };

/** Início e fim do turno em `dateStr` (yyyy-MM-dd) conforme os horários do grupo. */
function shiftRange(group: Group, dateStr: string, period: Period): { start: Date; end: Date } | null {
  const base = parse(dateStr, 'yyyy-MM-dd', new Date());
  if (!isValid(base)) return null;
  const d = hhmmToMinutes(group.dayStart);
  const n = hhmmToMinutes(group.nightStart);
  const dayLen = (((n - d) % 1440) + 1440) % 1440 || 720;
  const startMin = period === 'day' ? d : n;
  const lenMin = period === 'day' ? dayLen : 1440 - dayLen;
  const start = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 0, startMin);
  return { start, end: new Date(start.getTime() + lenMin * 60000) };
}

function Body({ groupId }: { groupId: string }) {
  const params = useSearchParams();
  const { state, now, createExtra, respondExtra, currentUserId } = useMockStore();
  const group = groupById(state, groupId)!;

  const [date, setDate] = useState(() => {
    const q = params.get('date');
    return q && isValid(parse(q, 'yyyy-MM-dd', new Date())) ? q : format(addDays(now, 1), 'yyyy-MM-dd');
  });
  const [period, setPeriod] = useState<Period>(() => (params.get('period') === 'night' ? 'night' : 'day'));
  const [slots, setSlots] = useState(1);
  const [note, setNote] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [showDouble, setShowDouble] = useState(false);

  const range = shiftRange(group, date, period);
  const startIso = range?.start.toISOString();
  const endIso = range?.end.toISOString();

  const staffing = range ? staffingForDay(state, groupId, range.start)[period] : null;

  const { free, dbl, busy } = useMemo(() => {
    if (!range) return { free: [], dbl: [], busy: [] };
    const month = startOfMonth(range.start);
    const rows = freeMembersFor(state, groupId, range.start, range.end)
      .filter((m) => m.user.id !== currentUserId)
      .map((m) => {
        const already = state.shifts.some(
          (s) => s.assignedUserId === m.user.id && s.groupId === groupId && s.startsAt === startIso && (s.status === 'scheduled' || s.status === 'swapped'),
        );
        // "faria Nh: noturno + este diurno": só o turno vizinho e as horas, sem grupo nem motivo
        const d = m.double
          ? previewDouble(state.shifts, { groupId, assignedUserId: m.user.id, startsAt: range.start.toISOString(), endsAt: range.end.toISOString(), period })
          : undefined;
        const other = d ? (d.first.startsAt === range.start.toISOString() ? d.second : d.first) : undefined;
        const doubleText = d && other
          ? `faria ${doubleHoursLabel(d.hours)}: ${periodLabel(other.period).toLowerCase()} + este ${periodLabel(period).toLowerCase()}`
          : undefined;
        return { ...m, already, doubleText, count: monthlyStats(state, m.user.id, groupId, month, now).scheduled };
      });
    const byLoad = (a: { count: number; user: { name: string } }, b: typeof a) => a.count - b.count || a.user.name.localeCompare(b.user.name);
    return {
      free: rows.filter((r) => r.available && !r.double).sort(byLoad),
      dbl: rows.filter((r) => r.available && r.double).sort(byLoad),
      busy: rows.filter((r) => !r.available),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, groupId, startIso, endIso, currentUserId, now]);

  const pickedValid = picked.filter((id) => free.some((f) => f.user.id === id) || dbl.some((f) => f.user.id === id));
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const after = staffing ? staffing.count + slots : 0;
  const afterLevel = staffing ? (after >= staffing.min ? 'ok' : after >= staffing.min - 1 ? 'warn' : 'critical') : 'ok';

  const row = ({ user, count, doubleText }: { user: (typeof free)[number]['user']; count: number; doubleText?: string }) => {
    const on = pickedValid.includes(user.id);
    return (
      <li key={user.id}>
        <label className={cn('flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border bg-card p-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring', on && 'border-primary bg-accent')}>
          <input type="checkbox" className="size-5 accent-[var(--primary)]" checked={on} onChange={() => toggle(user.id)} />
          <UserAvatar user={user} size="sm" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{user.name}</span>
            {doubleText ? <span className="num block text-xs text-warn-fg">{doubleText}</span> : null}
          </span>
          <span className="num text-xs text-muted-foreground">{count} {count === 1 ? 'plantão' : 'plantões'} no mês</span>
        </label>
      </li>
    );
  };

  const extras = state.extras.filter((x) => x.groupId === groupId).sort((a, b) => b.startsAt.localeCompare(a.startsAt));

  function send() {
    if (!range || pickedValid.length === 0) return;
    createExtra({
      groupId, startsAt: range.start.toISOString(), endsAt: range.end.toISOString(), period, slots,
      note: note.trim() || undefined, inviteUserIds: pickedValid,
    });
    toast.success(`${pickedValid.length === 1 ? 'Convite enviado' : `${pickedValid.length} convites enviados`} para o extra ${period === 'day' ? 'diurno' : 'noturno'}`);
    setPicked([]);
    setNote('');
  }

  return (
    <div>
      <PageHeader title="Plantão extra" subtitle={group.name} back="/gerente" />

      <section className="space-y-4 rounded-xl border bg-card p-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="extra-date">Dia</Label>
            <Input id="extra-date" type="date" className="h-11 num" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="extra-slots">Vagas</Label>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" className="size-11" aria-label="Menos uma vaga" onClick={() => setSlots((s) => Math.max(1, s - 1))}>−</Button>
              <Input id="extra-slots" type="number" min={1} max={10} className="h-11 w-16 text-center num" value={slots}
                onChange={(e) => setSlots(Math.min(10, Math.max(1, Number(e.target.value) || 1)))} />
              <Button type="button" variant="outline" className="size-11" aria-label="Mais uma vaga" onClick={() => setSlots((s) => Math.min(10, s + 1))}>+</Button>
            </div>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label id="extra-period-label">Turno</Label>
          <div role="radiogroup" aria-labelledby="extra-period-label" className="grid grid-cols-2 gap-2">
            {(['day', 'night'] as const).map((p) => (
              <button
                key={p} type="button" role="radio" aria-checked={period === p} onClick={() => setPeriod(p)}
                className={cn(
                  'flex h-11 items-center justify-center gap-2 rounded-lg border text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  period === p ? TONES[p].soft : 'bg-background text-muted-foreground hover:bg-muted',
                )}
              >
                {p === 'day' ? <Sun className="size-4" /> : <Moon className="size-4" />}
                {PERIOD_LABEL[p]}
                <span className="num text-xs opacity-80">{p === 'day' ? group.dayStart : group.nightStart}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="extra-note">Observação (opcional)</Label>
          <Textarea id="extra-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: cobertura de licença" />
        </div>
        {staffing ? (
          <p className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/60 px-3 py-2 text-sm">
            <span>Turno terá <b className="num">{staffing.count}/{staffing.min}</b></span>
            <span aria-hidden>→</span>
            <span>com extras <b className="num">{after}/{staffing.min}</b></span>
            <LevelBadge level={afterLevel} />
          </p>
        ) : null}
      </section>

      <section className="mt-5">
        <h2 className="font-display mb-1 text-base font-semibold">De folga</h2>
        <p className="mb-2 text-xs text-muted-foreground">Quem tem menos plantões no mês aparece primeiro, para equilibrar a carga.</p>
        {free.length === 0 ? (
          <EmptyState icon={UserPlus} title="Ninguém de folga" description={dbl.length ? 'Há pessoas disponíveis para dobra, logo abaixo.' : 'Tente outro dia ou turno.'} />
        ) : (
          <ul className="space-y-2">{free.map((r) => row(r))}</ul>
        )}

        <div className="mt-4">
          <button
            type="button" aria-expanded={showDouble} disabled={dbl.length === 0} onClick={() => setShowDouble((o) => !o)}
            className="flex min-h-11 w-full items-center gap-2 rounded-xl border bg-card px-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
          >
            <Zap className="size-4 shrink-0 text-warn-fg" aria-hidden />
            <span className="font-display flex-1 text-base font-semibold">Disponíveis para dobra <span className="num text-sm font-normal text-muted-foreground">({dbl.length})</span></span>
            <ChevronDown className={cn('size-4 shrink-0 transition-transform', showDouble && 'rotate-180')} aria-hidden />
          </button>
          {showDouble && dbl.length ? (
            <>
              <p className="mt-2 mb-2 text-xs text-muted-foreground">O extra emenda com um plantão já escalado: a pessoa ficaria em plantão contínuo. Convide só se fizer sentido.</p>
              <ul className="space-y-2">{dbl.map((r) => row(r))}</ul>
            </>
          ) : null}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" variant="outline" className="h-11" disabled={free.length === 0}
            onClick={() => setPicked(free.slice(0, Math.max(slots, 1)).map((f) => f.user.id))}>
            Escolher os {Math.min(slots, free.length) || ''} com menos plantões
          </Button>
          <Button type="button" className="h-11 flex-1 sm:flex-none" disabled={pickedValid.length === 0} onClick={send}>
            <Send /> Enviar convites{pickedValid.length ? ` (${pickedValid.length})` : ''}
          </Button>
        </div>
      </section>

      {busy.length > 0 ? (
        <section className="mt-5">
          <h2 className="font-display mb-2 text-base font-semibold">Indisponíveis</h2>
          <ul className="space-y-1.5">
            {busy.map(({ user, already }) => (
              <li key={user.id} className="flex min-h-11 items-center gap-3 rounded-xl border bg-muted/40 px-3 py-2 text-muted-foreground">
                <UserAvatar user={user} size="sm" className="opacity-60" />
                <span className="min-w-0 flex-1 truncate text-sm">{user.name}</span>
                <span className="text-xs">{already ? 'já escalado' : 'indisponível'}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-8">
        <h2 className="font-display mb-2 text-base font-semibold">Extras abertos</h2>
        {extras.length === 0 ? (
          <EmptyState icon={UserPlus} title="Nenhum extra ainda" description="Os convites enviados aparecem aqui com a resposta de cada pessoa." />
        ) : (
          <ul className="space-y-3">
            {extras.map((x) => {
              const accepted = x.invites.filter((i) => i.status === 'accepted').length;
              return (
                <li key={x.id} className="rounded-xl border bg-card p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn('flex size-8 items-center justify-center rounded-full', TONES[x.period].soft)}>
                      {x.period === 'day' ? <Sun className="size-4" /> : <Moon className="size-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="num text-sm font-medium">{formatShiftWhen(x.startsAt, x.endsAt)}</p>
                      {x.note ? <p className="truncate text-xs text-muted-foreground">{x.note}</p> : null}
                    </div>
                    <StatusBadge tone={accepted >= x.slots ? 'ok' : 'extra'}>
                      <span className="num">{accepted}/{x.slots}</span>&nbsp;{accepted >= x.slots ? 'preenchido' : 'vagas'}
                    </StatusBadge>
                  </div>
                  <ul className="mt-3 divide-y">
                    {x.invites.map((i) => {
                      const u = userById(state, i.userId);
                      return (
                        <li key={i.userId} className="flex flex-wrap items-center gap-2 py-2">
                          <UserAvatar user={u} size="sm" />
                          <span className="min-w-0 flex-1 truncate text-sm">{u?.name}</span>
                          <StatusBadge tone={INVITE_TONE[i.status]}>{INVITE_LABEL[i.status]}</StatusBadge>
                          <span className="flex gap-1">
                            {i.status === 'pending' ? (
                              <>
                                <Button variant="outline" className="h-11 px-3 text-xs" onClick={() => { const r = respondExtra(x.id, i.userId, 'accepted'); if (!r.ok) toast.error(r.error ?? 'Não foi possível registrar o aceite.'); }}>Simular aceite</Button>
                                <Button variant="outline" className="h-11 px-3 text-xs" onClick={() => respondExtra(x.id, i.userId, 'declined')}>Simular recusa</Button>
                              </>
                            ) : (
                              <Button variant="ghost" className="h-11 px-3 text-xs" onClick={() => respondExtra(x.id, i.userId, 'pending')}>Desfazer</Button>
                            )}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

export function ExtraView() {
  return <ManagerGate title="Plantão extra" back="/gerente">{(groupId) => <Body key={groupId} groupId={groupId} />}</ManagerGate>;
}
