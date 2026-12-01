'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, CalendarCheck, CalendarPlus, Minus, Plus, UserPlus, Users, UsersRound } from 'lucide-react';
import { toast } from 'sonner';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { OptionCard } from '@/components/views/onboarding/PatternPicker';
import { StepIndicator } from '@/components/views/onboarding/StepIndicator';
import { useMockStore } from '@/lib/mock/store';
import { membersOfGroup, userById } from '@/lib/mock/selectors';
import { firstName } from '@/lib/format';

const STEPS = ['Você', 'Grupo', 'Permissões', 'Escala'];

export default function OnboardingPage() {
  const { state, hydrated, currentUserId } = useMockStore();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [name, setName] = useState<string | null>(null);

  // grupo
  const [mode, setMode] = useState<'join' | 'create'>('join');
  const [code, setCode] = useState('');
  const [gName, setGName] = useState('');
  const [dayStart, setDayStart] = useState('07:00');
  const [nightStart, setNightStart] = useState('19:00');
  const [minDay, setMinDay] = useState(3);
  const [minNight, setMinNight] = useState(2);

  // permissões
  const [notif, setNotif] = useState(true);
  const [gcal, setGcal] = useState(false);

  const me = userById(state, currentUserId);
  const shownName = name ?? me?.name ?? '';
  const uti = state.groups[0];
  const utiMembers = uti ? membersOfGroup(state, uti.id) : [];
  const manager = utiMembers.find((m) => m.role === 'manager')?.user;

  if (!hydrated) {
    return (
      <main className="mx-auto w-full max-w-md p-6">
        <div className="h-6 w-full animate-pulse rounded bg-muted" />
        <div className="mt-8 h-64 animate-pulse rounded-xl bg-muted" />
      </main>
    );
  }

  const groupReady = mode === 'join' ? code.trim().length > 0 : gName.trim().length > 0;
  const next = () => setStep((s) => Math.min(STEPS.length - 1, s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));

  const confirmGroup = () => {
    toast.success(mode === 'join' ? `Você entrou em ${uti?.name ?? 'UTI Adulto'}` : `Grupo "${gName.trim()}" criado`);
    next();
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-8 pt-6">
      <StepIndicator steps={STEPS} current={step} />

      <div className="flex-1 py-8">
        {step === 0 ? (
          <div className="space-y-6">
            <div className="flex flex-col items-center gap-3 text-center">
              <UserAvatar user={me ? { ...me, name: shownName || me.name } : undefined} size="lg" className="size-20 text-2xl" />
              <h1 className="font-display text-3xl font-bold tracking-tight">Olá, {firstName(shownName || 'bem-vindo')}</h1>
              <p className="text-muted-foreground">Vimos seu nome e foto pelo Google. Está certo?</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="name">Como você quer ser chamado</Label>
              <Input id="name" value={shownName} onChange={(e) => setName(e.target.value)} className="h-11" autoComplete="name" />
              <p className="text-xs text-muted-foreground">{me?.email}</p>
            </div>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="space-y-5">
            <div className="space-y-1">
              <h1 className="font-display text-2xl font-bold tracking-tight">Seu grupo de escala</h1>
              <p className="text-muted-foreground">Entre no grupo da sua equipe ou crie um novo.</p>
            </div>
            <div role="radiogroup" aria-label="Como começar" className="grid grid-cols-2 gap-2">
              <OptionCard selected={mode === 'join'} onSelect={() => setMode('join')}>
                <UserPlus className="size-5 text-primary" aria-hidden />
                <span className="font-semibold">Entrar em um grupo</span>
                <span className="text-xs text-muted-foreground">Tenho um convite</span>
              </OptionCard>
              <OptionCard selected={mode === 'create'} onSelect={() => setMode('create')}>
                <UsersRound className="size-5 text-primary" aria-hidden />
                <span className="font-semibold">Criar grupo</span>
                <span className="text-xs text-muted-foreground">Sou gerente</span>
              </OptionCard>
            </div>

            {mode === 'join' ? (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="code">Código ou link de convite</Label>
                  <Input id="code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Ex.: UTI-4821 ou escala.app/c/uti" className="h-11" autoComplete="off" />
                </div>
                {code.trim() ? (
                  <div className="flex items-center gap-3 rounded-xl border bg-card p-3" aria-live="polite">
                    <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Users className="size-5" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold">{uti?.name ?? 'UTI Adulto'}</p>
                      <p className="text-sm text-muted-foreground">
                        <span className="num">{utiMembers.length || 8}</span> membros · gerente {manager?.name ?? 'Carla Souza'}
                      </p>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="gname">Nome do grupo</Label>
                  <Input id="gname" value={gName} onChange={(e) => setGName(e.target.value)} placeholder="Ex.: Centro Cirúrgico" className="h-11" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="ds">Turno diurno</Label>
                    <Input id="ds" type="time" value={dayStart} onChange={(e) => setDayStart(e.target.value)} className="num h-11" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ns">Turno noturno</Label>
                    <Input id="ns" type="time" value={nightStart} onChange={(e) => setNightStart(e.target.value)} className="num h-11" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Stepper label="Mínimo de pessoas de dia" value={minDay} onChange={setMinDay} />
                  <Stepper label="Mínimo de pessoas à noite" value={minNight} onChange={setMinNight} />
                </div>
              </div>
            )}
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-5">
            <div className="space-y-1">
              <h1 className="font-display text-2xl font-bold tracking-tight">Permissões</h1>
              <p className="text-muted-foreground">Você pode mudar isso depois, em Preferências.</p>
            </div>
            <PermissionRow icon={<Bell className="size-5" />} title="Notificações" checked={notif} onChange={setNotif}
              description="Lembretes de plantão, trocas e convites. Os avisos respeitam seu sono: nada toca no seu horário de silêncio." />
            <PermissionRow icon={<CalendarCheck className="size-5" />} title="Google Agenda" checked={gcal} onChange={setGcal}
              description="Compromissos pessoais viram horários indisponíveis, para evitar conflito com plantões. Seu gerente só vê “indisponível”." />
          </div>
        ) : null}

        {step === 3 ? (
          <div className="flex flex-col items-center gap-4 pt-6 text-center">
            <span className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <CalendarPlus className="size-8" aria-hidden />
            </span>
            <h1 className="font-display text-2xl font-bold tracking-tight">Tudo pronto, {firstName(shownName || 'bem-vindo')}</h1>
            <p className="max-w-xs text-muted-foreground">Cadastre sua escala para ver seus plantões no calendário e pedir trocas.</p>
          </div>
        ) : null}
      </div>

      <div className="space-y-2">
        {step === 0 ? <Button size="lg" className="h-12 w-full text-base" onClick={next}>Confirmar e continuar</Button> : null}
        {step === 1 ? <Button size="lg" className="h-12 w-full text-base" disabled={!groupReady} onClick={confirmGroup}>{mode === 'join' ? 'Entrar no grupo' : 'Criar grupo'}</Button> : null}
        {step === 2 ? <Button size="lg" className="h-12 w-full text-base" onClick={next}>Continuar</Button> : null}
        {step === 3 ? (
          <>
            <Button size="lg" className="h-12 w-full text-base" onClick={() => router.push('/escala/nova?from=onboarding')}>Cadastrar minha escala</Button>
            <Button variant="ghost" size="lg" className="h-12 w-full text-base" onClick={() => router.push('/calendario')}>Pular</Button>
          </>
        ) : null}
        {step > 0 && step < 3 ? <Button variant="ghost" className="h-11 w-full" onClick={back}>Voltar</Button> : null}
      </div>
    </main>
  );
}

function Stepper({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border bg-card p-2 pl-3">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex items-center gap-1">
        <Button type="button" variant="outline" size="icon" className="size-11" aria-label={`Diminuir: ${label}`} onClick={() => onChange(Math.max(1, value - 1))}>
          <Minus />
        </Button>
        <span className="num w-8 text-center font-display text-lg font-bold" aria-live="polite">{value}</span>
        <Button type="button" variant="outline" size="icon" className="size-11" aria-label={`Aumentar: ${label}`} onClick={() => onChange(Math.min(30, value + 1))}>
          <Plus />
        </Button>
      </div>
    </div>
  );
}

function PermissionRow({ icon, title, description, checked, onChange }: {
  icon: React.ReactNode; title: string; description: string; checked: boolean; onChange: (v: boolean) => void;
}) {
  const id = `perm-${title}`;
  return (
    <div className="flex items-start gap-3 rounded-xl border bg-card p-4">
      <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">{icon}</span>
      <div className="min-w-0 flex-1">
        <Label htmlFor={id} className="text-base font-semibold">{title}</Label>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} aria-label={title} className="mt-1" />
    </div>
  );
}
