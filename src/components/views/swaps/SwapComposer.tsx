'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { addDays, format, startOfWeek } from 'date-fns';
import { Ban, CalendarX, Check, Search, Send, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { UserAvatar } from '@/components/common/UserAvatar';
import { ShiftCard } from '@/components/shift/ShiftCard';
import { ShiftChip } from '@/components/shift/ShiftChip';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { firstName } from '@/lib/format';
import { freeMembersFor, groupById, shiftById, shiftsForUser, swapCandidates, userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { cn } from '@/lib/utils';
import { PageSkeleton } from './PageSkeleton';
import { dayLabel, shiftWhen } from './swap-utils';

function StepTitle({ n, children }: { n: number; children: string }) {
  return (
    <h2 className="mb-2 flex items-center gap-2 font-display text-base font-bold">
      <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground num">{n}</span>
      {children}
    </h2>
  );
}

export function SwapComposer() {
  const store = useMockStore();
  const { state, now, currentUserId, hydrated, requestSwap } = store;
  const router = useRouter();
  const params = useSearchParams();
  const shiftParam = params.get('shift');

  const [pickedShiftId, setPickedShiftId] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);
  const [targetId, setTargetId] = useState<string | null>(null);
  const [offered, setOffered] = useState<string[]>([]);
  const [noCounter, setNoCounter] = useState(false);
  const [message, setMessage] = useState('');
  const [query, setQuery] = useState('');

  const myShifts = useMemo(() => {
    const pendingIds = new Set(state.swaps.filter((s) => s.status === 'pending').map((s) => s.requesterShiftId));
    return shiftsForUser(state, currentUserId, now, addDays(now, 120)).filter(
      (s) => (s.status === 'scheduled' || s.status === 'swapped') && !pendingIds.has(s.id) && new Date(s.startsAt) > now,
    );
  }, [state, currentUserId, now]);

  const candidateParam = shiftParam ? shiftById(state, shiftParam) : undefined;
  const paramOk = !!candidateParam && myShifts.some((s) => s.id === candidateParam.id);
  const shiftId = pickedShiftId ?? (paramOk && !cleared ? candidateParam!.id : null);
  const shift = shiftId ? shiftById(state, shiftId) : undefined;
  const group = shift ? groupById(state, shift.groupId) : undefined;

  const colleagues = useMemo(() => {
    if (!shift) return [];
    return freeMembersFor(state, shift.groupId, shift.startsAt, shift.endsAt)
      .filter((m) => m.user.id !== currentUserId)
      .sort((a, b) => Number(b.available) - Number(a.available) || a.user.name.localeCompare(b.user.name));
  }, [state, shift, currentUserId]);
  const filtered = colleagues.filter((m) => m.user.name.toLowerCase().includes(query.trim().toLowerCase()));

  const candidates = useMemo(() => (shift && targetId ? swapCandidates(state, shift.id, targetId, now) : []), [state, shift, targetId, now]);
  const weeks = useMemo(() => {
    const map = new Map<string, typeof candidates>();
    for (const c of candidates) {
      const key = format(startOfWeek(new Date(c.startsAt), { weekStartsOn: 1 }), 'yyyy-MM-dd');
      map.set(key, [...(map.get(key) ?? []), c]);
    }
    return [...map.entries()];
  }, [candidates]);

  if (!hydrated) return <PageSkeleton />;

  const target = targetId ? userById(state, targetId) : undefined;
  const canSend = !!shift && !!target && (noCounter || offered.length > 0);

  const chooseShift = (id: string | null) => {
    setPickedShiftId(id);
    setCleared(id === null);
    setTargetId(null);
    setOffered([]);
    setNoCounter(false);
  };
  const chooseTarget = (id: string) => {
    setTargetId(id);
    setOffered([]);
    setNoCounter(false);
  };
  const toggleOffer = (id: string, on: boolean) => {
    setNoCounter(false);
    setOffered((cur) => (on ? [...cur, id] : cur.filter((x) => x !== id)));
  };

  const send = () => {
    if (!shift || !target) return;
    requestSwap({ requesterShiftId: shift.id, targetId: target.id, offeredShiftIds: noCounter ? [] : offered, message: message.trim() || undefined });
    toast.success(`Pedido enviado para ${firstName(target.name)}`);
    router.push('/trocas?tab=enviadas');
  };

  const summary =
    shift && target
      ? `Você pede que ${firstName(target.name)} cubra seu plantão de ${shiftWhen(shift)} ${
          noCounter || offered.length === 0
            ? 'sem contrapartida.'
            : `e se oferece para cobrir ${offered.length} de ${candidates.length} ${candidates.length === 1 ? 'data dela' : 'datas dela'}.`
        }`
      : '';

  return (
    <div className="space-y-6 pb-6">
      <PageHeader title="Pedir troca" subtitle="Passe um plantão para um colega do grupo" back="/trocas" />

      <section>
        <StepTitle n={1}>Plantão a passar</StepTitle>
        {shift ? (
          <div className="space-y-2">
            <ShiftCard shift={shift} />
            <Button variant="ghost" size="sm" className="min-h-9" onClick={() => chooseShift(null)}>
              Escolher outro plantão
            </Button>
          </div>
        ) : myShifts.length === 0 ? (
          <EmptyState icon={CalendarX} title="Nenhum plantão futuro" description="Você não tem plantões disponíveis para passar." />
        ) : (
          <div className="space-y-2">
            {shiftParam && !paramOk ? (
              <p className="rounded-lg border border-warn-border bg-warn-soft p-2 text-sm text-warn-fg">
                Esse plantão não pode ser trocado. Escolha outro abaixo.
              </p>
            ) : null}
            {myShifts.slice(0, 12).map((s) => (
              <button
                key={s.id}
                type="button"
                className="block w-full rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => chooseShift(s.id)}
              >
                <ShiftCard shift={s} />
              </button>
            ))}
          </div>
        )}
      </section>

      {shift ? (
        <section>
          <StepTitle n={2}>Colega</StepTitle>
          <div className="relative mb-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por nome" className="h-11 pl-9" aria-label="Buscar colega" />
          </div>
          {filtered.length === 0 ? (
            <EmptyState icon={Users} title="Ninguém encontrado" description={`Nenhum colega em ${group?.name ?? 'grupo'} com esse nome.`} />
          ) : (
            <ul className="grid gap-2 md:grid-cols-2">
              {filtered.map(({ user, available }) => {
                const selected = targetId === user.id;
                return (
                  <li key={user.id}>
                    <button
                      type="button"
                      disabled={!available}
                      aria-pressed={selected}
                      onClick={() => chooseTarget(user.id)}
                      className={cn(
                        'flex min-h-14 w-full items-center gap-3 rounded-xl border bg-card p-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                        available ? 'hover:bg-muted/50' : 'cursor-not-allowed opacity-60',
                        selected && 'border-primary ring-2 ring-primary/40',
                      )}
                    >
                      <UserAvatar user={user} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{user.name}</span>
                        <span className={cn('text-xs', available ? 'text-ok-fg' : 'text-muted-foreground')}>
                          {available ? 'Disponível nesse dia' : 'Indisponível'}
                        </span>
                      </span>
                      {selected ? <Check className="size-5 text-primary" aria-hidden /> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : null}

      {shift && target ? (
        <section>
          <StepTitle n={3}>O que ofereço em troca</StepTitle>
          <p className="mb-2 text-sm text-muted-foreground">
            Plantões de {firstName(target.name)} em que você está livre. Marque quantos quiser; a pessoa escolhe um.
          </p>
          {weeks.length === 0 ? (
            <p className="mb-2 rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
              {firstName(target.name)} não tem datas neste mês que você consiga cobrir. Você pode pedir só cobertura.
            </p>
          ) : (
            <div className="space-y-3">
              {weeks.map(([key, list]) => (
                <div key={key}>
                  <div className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground num">
                    Semana de {format(new Date(key + 'T12:00:00'), 'dd/MM')}
                  </div>
                  <ul className="space-y-1.5">
                    {list.map((c) => (
                      <li key={c.id}>
                        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border bg-card px-3 py-2 hover:bg-muted/50">
                          <Checkbox checked={offered.includes(c.id)} onCheckedChange={(v) => toggleOffer(c.id, !!v)} />
                          <span className="flex-1 font-medium num">{dayLabel(c.startsAt)}</span>
                          <ShiftChip shift={c} label="time" />
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
          <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-dashed bg-card px-3 py-2">
            <Checkbox
              checked={noCounter}
              onCheckedChange={(v) => {
                setNoCounter(!!v);
                if (v) setOffered([]);
              }}
            />
            <Ban className="size-4 text-muted-foreground" aria-hidden />
            <span className="text-sm font-medium">Sem contrapartida (só cobertura)</span>
          </label>
          <Textarea className="mt-3" rows={3} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Mensagem (opcional)" aria-label="Mensagem" />

          <div className="mt-4 rounded-xl border bg-muted/40 p-3">
            <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Resumo</div>
            <p className="mt-1 text-sm">{canSend ? summary : 'Marque ao menos uma data ou escolha "Sem contrapartida".'}</p>
          </div>
          <Button className="mt-3 h-11 w-full" disabled={!canSend} onClick={send}>
            <Send /> Enviar pedido
          </Button>
        </section>
      ) : null}
    </div>
  );
}
