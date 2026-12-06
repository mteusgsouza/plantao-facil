'use client';

import { Send } from 'lucide-react';
import { ManagerGate } from '@/components/common/ManagerGate';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { BusyMembersList } from './BusyMembersList';
import { DoubleCandidatesList } from './DoubleCandidatesList';
import { ExtraForm } from './ExtraForm';
import { ExtraVolunteers } from './ExtraVolunteers';
import { FreeMembersList } from './FreeMembersList';
import { OpenExtrasList } from './OpenExtrasList';
import { useExtraForm } from './useExtraForm';

function Body({ groupId }: { groupId: string }) {
  const x = useExtraForm(groupId);
  const { free, dbl, busy } = x.candidates;
  const count = x.pickedValid.length;

  return (
    <div>
      <PageHeader title="Plantão extra" subtitle={x.group.name} back="/gerente" />
      <ExtraForm group={x.group} values={x.form} staffing={x.staffing} after={x.after} afterLevel={x.afterLevel} />
      <ExtraVolunteers className="mt-5" groupId={groupId} date={x.form.date} period={x.form.period} />
      <section className="mt-5">
        <FreeMembersList members={free} doubleCount={dbl.length} picked={x.pickedValid} onPick={x.toggle} />
        <DoubleCandidatesList className="mt-4" members={dbl} picked={x.pickedValid} onPick={x.toggle} />
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-11"
            disabled={free.length === 0}
            onClick={x.pickLeastLoaded}
          >
            Escolher os {Math.min(x.form.slots, free.length) || ''} com menos plantões
          </Button>
          <Button
            type="button"
            className="h-11 flex-1 sm:flex-none"
            disabled={count === 0}
            onClick={() => void x.send()}
          >
            <Send /> Enviar convites{count ? ` (${count})` : ''}
          </Button>
        </div>
      </section>
      <BusyMembersList className="mt-5" members={busy} />
      <OpenExtrasList className="mt-8" groupId={groupId} />
    </div>
  );
}

export function ExtraView() {
  return (
    <ManagerGate title="Plantão extra" back="/gerente">
      {(groupId) => <Body key={groupId} groupId={groupId} />}
    </ManagerGate>
  );
}
