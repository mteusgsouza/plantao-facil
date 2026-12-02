'use client';

import { useState, type ComponentProps, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/FormField';
import { Label } from '@/components/ui/label';
import { useMockStore } from '@/lib/mock/store';
import { useBusy } from '@/lib/ui/useBusy';
import type { Group, GroupColor } from '@/lib/types';
import { GROUP_COLOR_LABEL, GROUP_COLORS, groupColorVars } from '@/lib/ui/colors';
import { cn } from '@/lib/utils';

export interface GroupSettingsFormProps extends Omit<ComponentProps<'form'>, 'onSubmit'> {
  group: Group;
}

const clamp = (s: string, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(Number(s) || 0)));

function ColorPicker({ value, onChange }: { value: GroupColor; onChange: (c: GroupColor) => void }) {
  return (
    <div className="space-y-1.5">
      <Label id="g-color-l">Cor do grupo</Label>
      <div role="radiogroup" aria-labelledby="g-color-l" className="flex gap-1">
        {GROUP_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={value === c}
            aria-label={GROUP_COLOR_LABEL[c]}
            onClick={() => onChange(c)}
            className="flex size-11 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span
              className={cn(
                'size-7 rounded-full border-2 border-transparent',
                value === c && 'ring-2 ring-foreground ring-offset-2 ring-offset-card',
              )}
              style={{ backgroundColor: groupColorVars(c).strong }}
            />
          </button>
        ))}
      </div>
    </div>
  );
}

/** Formulário de configurações do grupo (nome, cor, turnos, mínimos e descanso). */
export function GroupSettingsForm({ group, className, ...props }: GroupSettingsFormProps) {
  const { updateGroup } = useMockStore();
  const { busy, run } = useBusy();
  const [name, setName] = useState(group.name);
  const [dayStart, setDayStart] = useState(group.dayStart);
  const [nightStart, setNightStart] = useState(group.nightStart);
  const [minDay, setMinDay] = useState(String(group.minStaffDay));
  const [minNight, setMinNight] = useState(String(group.minStaffNight));
  const [rest, setRest] = useState(String(group.minRestHours));
  const [notice, setNotice] = useState(String(group.minChangeNoticeHours));
  const [color, setColor] = useState<GroupColor>(group.color);

  const valid = name.trim().length > 0 && dayStart && nightStart && dayStart !== nightStart;

  function save(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    void run(async () => {
      const r = await updateGroup(group.id, {
        name: name.trim(),
        color,
        dayStart,
        nightStart,
        minStaffDay: clamp(minDay, 0, 30),
        minStaffNight: clamp(minNight, 0, 30),
        minRestHours: clamp(rest, 0, 48),
        minChangeNoticeHours: clamp(notice, 0, 336),
      });
      if (r.ok) toast.success('Configurações salvas');
      else toast.error(r.error ?? 'Não foi possível salvar.');
    });
  }

  return (
    <form
      data-slot="group-settings-form"
      {...props}
      onSubmit={save}
      className={cn('space-y-4 rounded-xl border bg-card p-4', className)}
    >
      <FormField label="Nome do grupo" inputProps={{ value: name, onChange: (e) => setName(e.target.value) }} />
      <ColorPicker value={color} onChange={setColor} />
      <div className="grid grid-cols-2 gap-3">
        <FormField
          label="Início do diurno"
          classNames={{ input: 'num' }}
          inputProps={{ type: 'time', value: dayStart, onChange: (e) => setDayStart(e.target.value) }}
        />
        <FormField
          label="Início do noturno"
          classNames={{ input: 'num' }}
          inputProps={{ type: 'time', value: nightStart, onChange: (e) => setNightStart(e.target.value) }}
        />
        <FormField
          label="Mínimo de pessoas (diurno)"
          classNames={{ input: 'num' }}
          inputProps={{
            type: 'number',
            min: 0,
            inputMode: 'numeric',
            value: minDay,
            onChange: (e) => setMinDay(e.target.value),
          }}
        />
        <FormField
          label="Mínimo de pessoas (noturno)"
          classNames={{ input: 'num' }}
          inputProps={{
            type: 'number',
            min: 0,
            inputMode: 'numeric',
            value: minNight,
            onChange: (e) => setMinNight(e.target.value),
          }}
        />
      </div>
      <FormField
        label="Descanso mínimo entre plantões (horas)"
        classNames={{ input: 'num w-28' }}
        inputProps={{
          type: 'number',
          min: 0,
          inputMode: 'numeric',
          value: rest,
          onChange: (e) => setRest(e.target.value),
        }}
      />
      <FormField
        label="Antecedência mínima para desfazer troca ou pedir plantão de volta (horas)"
        hint="Dentro desse prazo antes do início, o pedido fica bloqueado e a pessoa precisa falar com a gerência."
        classNames={{ input: 'num w-28' }}
        inputProps={{
          type: 'number',
          min: 0,
          inputMode: 'numeric',
          value: notice,
          onChange: (e) => setNotice(e.target.value),
        }}
      />
      <Button type="submit" className="h-11" disabled={!valid || busy}>
        Salvar configurações
      </Button>
    </form>
  );
}
