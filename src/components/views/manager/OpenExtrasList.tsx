'use client';

import { Moon, Sun, UserPlus } from 'lucide-react';
import type { ComponentProps } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/EmptyState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Button } from '@/components/ui/button';
import { formatShiftWhen } from '@/lib/format';
import { groupById, userById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import type { ExtraRequest } from '@/lib/types';
import { TONES } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import { INVITE_LABEL, INVITE_TONE } from './extra-utils';

export interface OpenExtrasListProps extends Omit<ComponentProps<'section'>, 'children'> {
  groupId: string;
}

/** `demo`: só nos grupos de exemplo o gerente simula a resposta; em grupo real cada pessoa responde por si. */
function InviteRow({
  extra,
  invite,
  demo,
}: {
  extra: ExtraRequest;
  invite: ExtraRequest['invites'][number];
  demo: boolean;
}) {
  const { state, respondExtra } = useMockStore();
  const u = userById(state, invite.userId);
  return (
    <li className="flex flex-wrap items-center gap-2 py-2">
      <UserAvatar user={u} size="sm" />
      <span className="min-w-0 flex-1 truncate text-sm">{u?.name}</span>
      <StatusBadge tone={INVITE_TONE[invite.status]}>{INVITE_LABEL[invite.status]}</StatusBadge>
      <span className="flex gap-1">
        {!demo ? null : invite.status === 'pending' ? (
          <>
            <Button
              variant="outline"
              className="h-11 px-3 text-xs"
              onClick={async () => {
                const r = await respondExtra(extra.id, invite.userId, 'accepted');
                if (!r.ok) toast.error(r.error ?? 'Não foi possível registrar o aceite.');
              }}
            >
              Simular aceite
            </Button>
            <Button
              variant="outline"
              className="h-11 px-3 text-xs"
              onClick={() => void respondExtra(extra.id, invite.userId, 'declined')}
            >
              Simular recusa
            </Button>
          </>
        ) : (
          <Button
            variant="ghost"
            className="h-11 px-3 text-xs"
            onClick={() => void respondExtra(extra.id, invite.userId, 'pending')}
          >
            Desfazer
          </Button>
        )}
      </span>
    </li>
  );
}

function CancelExtraButton({ extraId }: { extraId: string }) {
  const { cancelExtra } = useMockStore();
  return (
    <Button
      variant="outline"
      className="h-11 px-3 text-xs"
      onClick={async () => {
        const r = await cancelExtra(extraId);
        if (r.ok) toast.success('Extra cancelado.');
        else toast.error(r.error ?? 'Não foi possível cancelar.');
      }}
    >
      Cancelar extra
    </Button>
  );
}

function ExtraCard({ extra }: { extra: ExtraRequest }) {
  const { state, now } = useMockStore();
  const demo = !groupById(state, extra.groupId)?.remote;
  const accepted = extra.invites.filter((i) => i.status === 'accepted').length;
  const full = accepted >= extra.slots;
  const canCancel = !demo && !full && new Date(extra.startsAt) > now;
  return (
    <li data-slot="open-extra-card" data-full={full || undefined} className="rounded-xl border bg-card p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className={cn('flex size-8 items-center justify-center rounded-full', TONES[extra.period].soft)}>
          {extra.period === 'day' ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium num">{formatShiftWhen(extra.startsAt, extra.endsAt)}</p>
          {extra.note ? <p className="truncate text-xs text-muted-foreground">{extra.note}</p> : null}
        </div>
        <StatusBadge tone={full ? 'ok' : 'extra'}>
          <span className="num">
            {accepted}/{extra.slots}
          </span>
          &nbsp;{full ? 'preenchido' : 'vagas'}
        </StatusBadge>
      </div>
      <ul className="mt-3 divide-y">
        {extra.invites.map((i) => (
          <InviteRow key={i.userId} extra={extra} invite={i} demo={demo} />
        ))}
      </ul>
      {canCancel ? (
        <div className="mt-2 flex justify-end">
          <CancelExtraButton extraId={extra.id} />
        </div>
      ) : null}
    </li>
  );
}

/** Extras já criados no grupo, com a resposta de cada convite (simulada só nos grupos de exemplo). */
export function OpenExtrasList({ groupId, className, ...props }: OpenExtrasListProps) {
  const { state } = useMockStore();
  const extras = state.extras.filter((x) => x.groupId === groupId).sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  return (
    <section data-slot="open-extras-list" {...props} className={cn(className)}>
      <h2 className="mb-2 font-display text-base font-semibold">Extras abertos</h2>
      {extras.length === 0 ? (
        <EmptyState
          icon={UserPlus}
          title="Nenhum extra ainda"
          description="Os convites enviados aparecem aqui com a resposta de cada pessoa."
        />
      ) : (
        <ul className="space-y-3">
          {extras.map((x) => (
            <ExtraCard key={x.id} extra={x} />
          ))}
        </ul>
      )}
    </section>
  );
}
