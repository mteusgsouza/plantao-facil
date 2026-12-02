'use client';

import { useRouter } from 'next/navigation';
import { useState, type ComponentProps } from 'react';
import { toast } from 'sonner';
import { SettingSwitchRow } from '@/components/common/SettingRow';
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
import { useBusy } from '@/lib/ui/useBusy';
import { cn } from '@/lib/utils';

export interface OnDutyRowProps extends Omit<ComponentProps<'div'>, 'children'> {
  groupId: string;
  /** Faz plantão hoje neste grupo. */
  onDuty: boolean;
}

/**
 * Na própria linha do gerente: "Também faço plantão neste grupo" (G-09). Ligar leva ao cadastro da escala; desligar
 * com escala ativa pede confirmação (a escala local é desativada e os plantões futuros somem).
 */
export function OnDutyRow({ groupId, onDuty, className, ...props }: OnDutyRowProps) {
  const router = useRouter();
  const { state, currentUserId, setMyOnDuty } = useMockStore();
  const { busy, run } = useBusy();
  const [confirming, setConfirming] = useState(false);
  const hasPattern = state.patterns.some((p) => p.userId === currentUserId && p.groupId === groupId && p.active);

  const apply = (value: boolean) =>
    run(async () => {
      const r = await setMyOnDuty(groupId, value);
      if (!r.ok) return toast.error(r.error ?? 'Não foi possível mudar.');
      if (value) return router.push(`/escala/nova?group=${groupId}`);
      toast.success('Agora você só gerencia este grupo');
    });
  const change = (value: boolean) => {
    if (!value && hasPattern) return setConfirming(true);
    void apply(value);
  };

  return (
    <>
      <SettingSwitchRow
        data-slot="on-duty-row"
        {...props}
        title="Também faço plantão neste grupo"
        checked={onDuty}
        onCheckedChange={change}
        classNames={{ root: busy ? 'opacity-60' : undefined }}
        className={cn('border-t pt-3', className)}
      />
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent data-slot="on-duty-dialog">
          <DialogHeader>
            <DialogTitle>Deixar de fazer plantão neste grupo?</DialogTitle>
            <DialogDescription>
              Sua escala neste grupo será desativada e seus plantões futuros sem troca saem do calendário. Os plantões
              passados ficam. Você continua gerente.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className="h-11 sm:h-8" onClick={() => setConfirming(false)}>
              Cancelar
            </Button>
            <Button
              className="h-11 sm:h-8"
              onClick={() => {
                setConfirming(false);
                void apply(false);
              }}
            >
              Deixar de fazer plantão
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
