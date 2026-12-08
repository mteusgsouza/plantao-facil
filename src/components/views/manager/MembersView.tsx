'use client';

import { ManagerGate } from '@/components/common/ManagerGate';
import { PageHeader } from '@/components/common/PageHeader';
import { groupById } from '@/lib/mock/selectors';
import { useMockStore } from '@/lib/mock/store';
import { GroupSettingsForm } from './GroupSettingsForm';
import { InviteDialog } from '@/components/common/InviteDialog';
import { MembersList } from './MembersList';

function Body({ groupId }: { groupId: string }) {
  const { state } = useMockStore();
  const group = groupById(state, groupId)!;

  return (
    <div>
      <PageHeader title="Membros" subtitle={group.name} action={<InviteDialog group={group} manager />} />
      <MembersList groupId={groupId} />
      <section className="mt-6">
        <h2 className="mb-2 font-display text-base font-semibold">Configurações do grupo</h2>
        <GroupSettingsForm
          key={`${group.id}-${group.name}-${group.dayStart}-${group.nightStart}-${group.minStaffDay}-${group.minStaffNight}-${group.minRestHours}-${group.minChangeNoticeHours}-${group.color}`}
          group={group}
        />
      </section>
    </div>
  );
}

export function MembersView() {
  return (
    <ManagerGate title="Membros" back="/gerente">
      {(groupId) => <Body key={groupId} groupId={groupId} />}
    </ManagerGate>
  );
}
