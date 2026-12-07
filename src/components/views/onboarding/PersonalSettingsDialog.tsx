'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { ColorSwatchPicker } from '@/components/common/ColorSwatchPicker';
import { FormField } from '@/components/common/FormField';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useMockStore } from '@/lib/mock/store';
import type { Group, GroupColor } from '@/lib/types';
import { useBusy } from '@/lib/ui/useBusy';

function SettingsForm({ group, onDone }: { group: Group; onDone: () => void }) {
  const { updateGroup } = useMockStore();
  const { busy, run } = useBusy();
  const [name, setName] = useState(group.name);
  const [color, setColor] = useState<GroupColor>(group.color);
  const save = () =>
    void run(async () => {
      const r = await updateGroup(group.id, { name: name.trim(), color });
      if (!r.ok) return void toast.error(r.error ?? 'Não foi possível salvar.');
      toast.success('Escala atualizada');
      onDone();
    });
  return (
    <>
      <div className="flex flex-col gap-4">
        <FormField
          label="Nome da escala"
          inputProps={{ value: name, maxLength: 60, onChange: (e) => setName(e.target.value) }}
        />
        <ColorSwatchPicker value={color} onChange={setColor} label="Cor da escala" />
      </div>
      <DialogFooter>
        <Button className="h-11" disabled={busy || !name.trim()} onClick={save}>
          Salvar
        </Button>
      </DialogFooter>
    </>
  );
}

/** Ajustes de uma escala pessoal: nome e cor (aparecem no calendário). */
export function PersonalSettingsDialog({
  group,
  open,
  onOpenChange,
  className,
}: {
  className?: string;
  group: Group;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-slot="personal-settings-dialog" className={className}>
        <DialogHeader>
          <DialogTitle>Ajustes da escala</DialogTitle>
          <DialogDescription>Só você vê esta escala.</DialogDescription>
        </DialogHeader>
        {open ? <SettingsForm group={group} onDone={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}
