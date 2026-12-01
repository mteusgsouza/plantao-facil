'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { AlertTriangle, ArrowRight, History, Inbox, Plus, Send } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { SwapStatusBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { doubleSpan } from '@/components/shift/DoubleInfo';
import { ShiftChip } from '@/components/shift/ShiftChip';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { doubleHoursLabel, previewDouble } from '@/lib/schedule/doubles';
import { isAvailable } from '@/lib/schedule/availability';
import { firstName, formatDateTime } from '@/lib/format';
import { groupById, shiftById, userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import type { MockState, Shift, SwapRequest } from '@/lib/types';
import { cn } from '@/lib/utils';
import { PageSkeleton } from './PageSkeleton';
import { dayLabel, shiftDayPeriod, shiftWhen } from './swap-utils';

type Tab = 'recebidas' | 'enviadas' | 'historico';
const TABS: Tab[] = ['recebidas', 'enviadas', 'historico'];

const REASON: Record<string, string> = {
  overlap: 'você já tem plantão nesse horário',
  absence: 'você tem falta/atestado nesse horário',
  rest: 'não respeita o descanso mínimo',
  personal: 'conflita com um compromisso seu',
};

function ShiftLine({ shift, label }: { shift: Shift; label?: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border bg-background px-2.5 py-2 text-sm">
      <ShiftChip shift={shift} label="icon" />
      <span className="font-medium num">{dayLabel(shift.startsAt)}</span>
      <span className="num text-muted-foreground">{shiftWhen(shift).split(' ').slice(2).join(' ')}</span>
      {label ? <span className="ml-auto text-xs text-muted-foreground">{label}</span> : null}
    </div>
  );
}

/** Conflitos de disponibilidade ao aceitar: eu cubro o plantão dela; ela cobre o escolhido. */
function conflicts(state: MockState, swap: SwapRequest, chosen: Shift | undefined) {
  const rs = shiftById(state, swap.requesterShiftId);
  if (!rs) return [] as string[];
  const rest = groupById(state, rs.groupId)?.minRestHours ?? 11;
  const out: string[] = [];
  const mine = isAvailable(swap.targetId, rs.startsAt, rs.endsAt, state, rest, { ignoreShiftIds: chosen ? [chosen.id] : [] });
  if (!mine.ok) out.push(`Para você: ${REASON[mine.reason ?? ''] ?? 'indisponível'}.`);
  if (chosen) {
    const hers = isAvailable(swap.requesterId, chosen.startsAt, chosen.endsAt, state, rest, { ignoreShiftIds: [rs.id] });
    if (!hers.ok) out.push(`${firstName(userById(state, swap.requesterId)?.name ?? 'A pessoa')} não está mais disponível em ${dayLabel(chosen.startsAt)}.`);
  }
  return out;
}

function ReceivedCard({ swap }: { swap: SwapRequest }) {
  const { state, acceptSwap, rejectSwap } = useMockStore();
  const requester = userById(state, swap.requesterId);
  const rs = shiftById(state, swap.requesterShiftId);
  const offeredShifts = swap.offeredShiftIds.map((id) => shiftById(state, id)).filter((s): s is Shift => !!s);
  const [choice, setChoice] = useState<string>('');
  const [open, setOpen] = useState(false);
  if (!rs) return null;
  const needsChoice = offeredShifts.length > 0;
  const chosen = offeredShifts.find((s) => s.id === choice);
  const issues = open ? conflicts(state, swap, chosen) : [];
  // dobra para o usuário atual: assume o plantão dela e (se houver) cede o escolhido
  const dbl = open
    ? previewDouble(state.shifts.filter((s) => s.id !== chosen?.id), { groupId: rs.groupId, assignedUserId: swap.targetId, startsAt: rs.startsAt, endsAt: rs.endsAt, period: rs.period })
    : undefined;
  const name = firstName(requester?.name ?? 'A pessoa');

  const confirm = () => {
    const r = acceptSwap(swap.id, chosen?.id);
    if (!r.ok) {
      toast.error(r.error ?? 'Não foi possível aceitar a troca.');
      return;
    }
    setOpen(false);
    toast.success('Troca aceita');
  };

  return (
    <li className="rounded-xl border bg-card p-3">
      <div className="flex items-center gap-3">
        <UserAvatar user={requester} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{requester?.name}</div>
          <div className="text-xs text-muted-foreground">pede que você cubra</div>
        </div>
        <SwapStatusBadge status={swap.status} />
      </div>
      <div className="mt-3 space-y-2">
        <ShiftLine shift={rs} label={groupById(state, rs.groupId)?.name} />
        {swap.message ? <p className="rounded-lg bg-muted/60 px-3 py-2 text-sm italic">&ldquo;{swap.message}&rdquo;</p> : null}
        {needsChoice ? (
          <div>
            <div className="mb-1 text-sm font-medium">{name} se oferece para cobrir uma destas datas suas:</div>
            <RadioGroup value={choice} onValueChange={(v) => setChoice(String(v))}>
              {offeredShifts.map((s) => (
                <label key={s.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border bg-background px-3 py-2 hover:bg-muted/50">
                  <RadioGroupItem value={s.id} />
                  <span className="flex-1 text-sm font-medium num">{shiftWhen(s)}</span>
                  <ShiftChip shift={s} label="icon" />
                </label>
              ))}
            </RadioGroup>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Sem contrapartida: só cobertura.</p>
        )}
      </div>
      <div className="mt-3 flex gap-2">
        <Button className="h-11 flex-1" disabled={needsChoice && !chosen} onClick={() => setOpen(true)}>
          Aceitar
        </Button>
        <Button
          variant="outline"
          className="h-11 flex-1"
          onClick={() => {
            rejectSwap(swap.id);
            toast('Pedido recusado');
          }}
        >
          Recusar
        </Button>
      </div>
      {needsChoice && !chosen ? <p className="mt-1.5 text-xs text-muted-foreground">Escolha uma data para aceitar.</p> : null}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar troca</DialogTitle>
            <DialogDescription>
              Você passa a trabalhar {shiftDayPeriod(rs)} ({shiftWhen(rs).split(' ').slice(2).join(' ')})
              {chosen ? `; ${name} trabalha no seu ${shiftDayPeriod(chosen)}.` : ', sem contrapartida.'}
            </DialogDescription>
          </DialogHeader>
          {issues.length ? (
            <div className="flex gap-2 rounded-lg border border-warn-border bg-warn-soft p-3 text-sm text-warn-fg">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <div>
                <p className="font-medium">Possível conflito</p>
                <ul className="list-disc pl-4">{issues.map((i) => <li key={i}>{i}</li>)}</ul>
              </div>
            </div>
          ) : null}
          {dbl ? (
            <div className="flex gap-2 rounded-lg border p-3 text-sm tone-warn">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <p>
                <span className="font-medium">Esta troca gera uma dobra de {doubleHoursLabel(dbl.hours)}</span> para você (<span className="num">{doubleSpan(dbl)}</span>).
                Planeje o descanso.
              </p>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" className="h-11" onClick={() => setOpen(false)}>Voltar</Button>
            <Button className="h-11" onClick={confirm}>{issues.length ? 'Aceitar mesmo assim' : 'Confirmar'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </li>
  );
}

function SentCard({ swap }: { swap: SwapRequest }) {
  const { state, cancelSwap } = useMockStore();
  const target = userById(state, swap.targetId);
  const rs = shiftById(state, swap.requesterShiftId);
  const offered = swap.offeredShiftIds.map((id) => shiftById(state, id)).filter((s): s is Shift => !!s);
  if (!rs) return null;
  return (
    <li className="rounded-xl border bg-card p-3">
      <div className="flex items-center gap-3">
        <UserAvatar user={target} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{target?.name}</div>
          <div className="text-xs text-muted-foreground">aguardando resposta · enviado {formatDateTime(swap.createdAt)}</div>
        </div>
        <SwapStatusBadge status={swap.status} />
      </div>
      <div className="mt-3 space-y-2">
        <ShiftLine shift={rs} label="seu plantão" />
        <p className="text-sm text-muted-foreground">
          {offered.length ? <>Você oferece: <span className="num">{offered.map((s) => dayLabel(s.startsAt)).join(', ')}</span></> : 'Sem contrapartida.'}
        </p>
      </div>
      <Button
        variant="outline"
        className="mt-3 h-11 w-full"
        onClick={() => {
          cancelSwap(swap.id);
          toast('Pedido cancelado');
        }}
      >
        Cancelar pedido
      </Button>
    </li>
  );
}

function HistoryCard({ swap }: { swap: SwapRequest }) {
  const { state, currentUserId } = useMockStore();
  const mineReq = swap.requesterId === currentUserId;
  const other = userById(state, mineReq ? swap.targetId : swap.requesterId);
  const rs = shiftById(state, swap.requesterShiftId);
  const accepted = swap.acceptedShiftId ? shiftById(state, swap.acceptedShiftId) : undefined;
  return (
    <li className="rounded-xl border bg-card p-3">
      <div className="flex items-center gap-3">
        <UserAvatar user={other} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{swap.status === 'accepted' ? `Trocado com ${firstName(other?.name ?? '?')}` : other?.name}</div>
          <div className="text-xs text-muted-foreground num">{formatDateTime(swap.respondedAt ?? swap.createdAt)}</div>
        </div>
        <SwapStatusBadge status={swap.status} />
      </div>
      {rs ? (
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <span className="text-muted-foreground">{mineReq ? 'Seu plantão' : 'Plantão dela(e)'}:</span>
          <span className="font-medium num">{shiftWhen(rs)}</span>
          {accepted ? (
            <>
              <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden />
              <span className="font-medium num">{dayLabel(accepted.startsAt)}</span>
            </>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function Inner() {
  const { state, currentUserId, hydrated } = useMockStore();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const raw = params.get('tab');
  const tab: Tab = TABS.includes(raw as Tab) ? (raw as Tab) : 'recebidas';

  if (!hydrated) return <PageSkeleton />;

  const mine = state.swaps.filter((s) => s.requesterId === currentUserId || s.targetId === currentUserId);
  const byRecent = (a: SwapRequest, b: SwapRequest) => (b.respondedAt ?? b.createdAt).localeCompare(a.respondedAt ?? a.createdAt);
  const received = mine.filter((s) => s.status === 'pending' && s.targetId === currentUserId).sort(byRecent);
  const sent = mine.filter((s) => s.status === 'pending' && s.requesterId === currentUserId).sort(byRecent);
  const history = mine.filter((s) => s.status !== 'pending').sort(byRecent);

  const setTab = (t: string) => router.replace(`${pathname}?tab=${t}`, { scroll: false });
  const counts: Record<Tab, number> = { recebidas: received.length, enviadas: sent.length, historico: history.length };
  const labels: Record<Tab, string> = { recebidas: 'Recebidas', enviadas: 'Enviadas', historico: 'Histórico' };

  return (
    <div className="pb-6">
      <PageHeader
        title="Trocas"
        subtitle="Pedidos de troca de plantão"
        action={
          <Link href="/trocas/nova" className={cn(buttonVariants({ size: 'sm' }), 'h-10 px-3')}>
            <Plus /> Pedir troca
          </Link>
        }
      />
      <Tabs value={tab} onValueChange={(v) => setTab(String(v))}>
        <TabsList className="!h-11 w-full">
          {TABS.map((t) => (
            <TabsTrigger key={t} value={t} className="min-h-9">
              {labels[t]}
              <span className={cn('num rounded-full px-1.5 text-[11px]', t === 'recebidas' && counts[t] > 0 ? 'bg-critical text-white' : 'bg-muted-foreground/15')}>{counts[t]}</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="mt-4">
        {tab === 'recebidas' ? (
          received.length ? (
            <ul className="grid gap-3 md:grid-cols-2">{received.map((s) => <ReceivedCard key={s.id} swap={s} />)}</ul>
          ) : (
            <EmptyState icon={Inbox} title="Nenhum pedido para você" description="Quando alguém pedir para você cobrir um plantão, aparece aqui." />
          )
        ) : null}
        {tab === 'enviadas' ? (
          sent.length ? (
            <ul className="grid gap-3 md:grid-cols-2">{sent.map((s) => <SentCard key={s.id} swap={s} />)}</ul>
          ) : (
            <EmptyState
              icon={Send}
              title="Você não tem pedidos em aberto"
              description="Precisa passar um plantão? Peça a um colega."
              action={<Link href="/trocas/nova" className={buttonVariants({ size: 'sm' })}>Pedir troca</Link>}
            />
          )
        ) : null}
        {tab === 'historico' ? (
          history.length ? (
            <ul className="grid gap-3 md:grid-cols-2">{history.map((s) => <HistoryCard key={s.id} swap={s} />)}</ul>
          ) : (
            <EmptyState icon={History} title="Sem histórico ainda" description="Trocas aceitas, recusadas ou canceladas ficam registradas aqui." />
          )
        ) : null}
      </div>
    </div>
  );
}

export function SwapInbox() {
  return <Inner />;
}
