'use client';

import { useState } from 'react';
import { Copy, Link2, UserPlus, Users } from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { groupById, membersOfGroup } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import type { Group, GroupColor, Role } from '@/lib/types';
import { GROUP_COLOR_LABEL, GROUP_COLORS, groupColorVars } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';
import { ManagerGate } from './ManagerGate';

function InviteDialog({ group }: { group: Group }) {
  const link = `https://escala.exemplo/convite/${group.id}-${group.name.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 8)}x7k2`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      toast.success('Link copiado');
    } catch {
      toast.error('Não foi possível copiar. Selecione o link e copie manualmente.');
    }
  }
  return (
    <Dialog>
      <DialogTrigger render={<Button className="h-11" />}>
        <UserPlus /> Convidar
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Convidar para {group.name}</DialogTitle>
          <DialogDescription>Quem abrir o link entra no grupo como membro. Este é um link de exemplo.</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2">
          <Link2 className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <Input readOnly value={link} aria-label="Link de convite" className="h-11 num" onFocus={(e) => e.currentTarget.select()} />
        </div>
        <DialogFooter>
          <Button className="h-11" onClick={copy}><Copy /> Copiar link</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function GroupSettings({ group }: { group: Group }) {
  const { updateGroup } = useMockStore();
  const [name, setName] = useState(group.name);
  const [dayStart, setDayStart] = useState(group.dayStart);
  const [nightStart, setNightStart] = useState(group.nightStart);
  const [minDay, setMinDay] = useState(String(group.minStaffDay));
  const [minNight, setMinNight] = useState(String(group.minStaffNight));
  const [rest, setRest] = useState(String(group.minRestHours));
  const [color, setColor] = useState<GroupColor>(group.color);

  const num = (s: string, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(Number(s) || 0)));
  const valid = name.trim().length > 0 && dayStart && nightStart && dayStart !== nightStart;

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    updateGroup(group.id, {
      name: name.trim(), color, dayStart, nightStart,
      minStaffDay: num(minDay, 0, 30), minStaffNight: num(minNight, 0, 30), minRestHours: num(rest, 0, 48),
    });
    toast.success('Configurações salvas');
  }

  return (
    <form onSubmit={save} className="space-y-4 rounded-xl border bg-card p-4">
      <div className="space-y-1.5">
        <Label htmlFor="g-name">Nome do grupo</Label>
        <Input id="g-name" className="h-11" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label id="g-color-l">Cor do grupo</Label>
        <div role="radiogroup" aria-labelledby="g-color-l" className="flex gap-1">
          {GROUP_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={color === c}
              aria-label={GROUP_COLOR_LABEL[c]}
              onClick={() => setColor(c)}
              className="flex size-11 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span
                className={cn('size-7 rounded-full border-2 border-transparent', color === c && 'ring-2 ring-foreground ring-offset-2 ring-offset-card')}
                style={{ backgroundColor: groupColorVars(c).strong }}
              />
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="g-day">Início do diurno</Label>
          <Input id="g-day" type="time" className="h-11 num" value={dayStart} onChange={(e) => setDayStart(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="g-night">Início do noturno</Label>
          <Input id="g-night" type="time" className="h-11 num" value={nightStart} onChange={(e) => setNightStart(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="g-min-day">Mínimo de pessoas (diurno)</Label>
          <Input id="g-min-day" type="number" min={0} inputMode="numeric" className="h-11 num" value={minDay} onChange={(e) => setMinDay(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="g-min-night">Mínimo de pessoas (noturno)</Label>
          <Input id="g-min-night" type="number" min={0} inputMode="numeric" className="h-11 num" value={minNight} onChange={(e) => setMinNight(e.target.value)} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="g-rest">Descanso mínimo entre plantões (horas)</Label>
        <Input id="g-rest" type="number" min={0} inputMode="numeric" className="h-11 w-28 num" value={rest} onChange={(e) => setRest(e.target.value)} />
      </div>
      <Button type="submit" className="h-11" disabled={!valid}>Salvar configurações</Button>
    </form>
  );
}

function Body({ groupId }: { groupId: string }) {
  const { state, setMemberRole, currentUserId } = useMockStore();
  const group = groupById(state, groupId)!;
  const members = membersOfGroup(state, groupId).sort((a, b) => (a.role === b.role ? a.user.name.localeCompare(b.user.name) : a.role === 'manager' ? -1 : 1));

  function change(userId: string, name: string, role: Role) {
    setMemberRole(groupId, userId, role);
    toast.success(role === 'manager' ? `${name} agora é gerente` : `${name} agora é membro`);
  }

  return (
    <div>
      <PageHeader title="Membros" subtitle={group.name} action={<InviteDialog group={group} />} />

      <section>
        <h2 className="font-display mb-2 text-base font-semibold">Pessoas do grupo <span className="num text-sm font-normal text-muted-foreground">({members.length})</span></h2>
        {members.length === 0 ? (
          <EmptyState icon={Users} title="Sem membros" description="Convide pessoas pelo botão acima." />
        ) : (
          <ul className="space-y-2">
            {members.map((m) => (
              <li key={m.userId} className="flex items-center gap-3 rounded-xl border bg-card p-3">
                <UserAvatar user={m.user} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{m.user.name}{m.userId === currentUserId ? ' (você)' : ''}</p>
                  <p className="truncate text-xs text-muted-foreground">{m.user.email}</p>
                </div>
                <label className="sr-only" htmlFor={`role-${m.userId}`}>Papel de {m.user.name}</label>
                <select
                  id={`role-${m.userId}`} value={m.role}
                  onChange={(e) => change(m.userId, m.user.name, e.target.value as Role)}
                  className="h-11 rounded-lg border bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="member">Membro</option>
                  <option value="manager">Gerente</option>
                </select>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6">
        <h2 className="font-display mb-2 text-base font-semibold">Configurações do grupo</h2>
        <GroupSettings key={`${group.id}-${group.name}-${group.dayStart}-${group.nightStart}-${group.minStaffDay}-${group.minStaffNight}-${group.minRestHours}-${group.color}`} group={group} />
      </section>
    </div>
  );
}

export function MembersView() {
  return <ManagerGate title="Membros" back="/gerente">{(groupId) => <Body key={groupId} groupId={groupId} />}</ManagerGate>;
}
