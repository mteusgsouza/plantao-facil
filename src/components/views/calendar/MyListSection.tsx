'use client';

import Link from 'next/link';
import { CalendarPlus, Repeat } from 'lucide-react';
import { useState } from 'react';
import { RegisterSwapDialog } from '@/components/personal/RegisterSwapDialog';
import { Button, buttonVariants } from '@/components/ui/button';
import { useMockStore } from '@/lib/mock/store';
import { upcomingSwappableShifts } from '@/lib/personal/swaps';
import { cn } from '@/lib/utils';
import { MyCalendarList } from './MyCalendarList';
import type { CalendarItem } from './myCalendarData';

export interface MyListSectionProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  items: CalendarItem[];
}

/** Lista dos próximos 30 dias e as ações que não dependem de um dia escolhido. */
export function MyListSection({ items, className, ...props }: MyListSectionProps) {
  const { state, now, currentUserId } = useMockStore();
  const [swapOpen, setSwapOpen] = useState(false);
  const canSwap = upcomingSwappableShifts(state, currentUserId, now).length > 0;
  return (
    <div data-slot="my-list-section" {...props} className={cn('flex flex-col gap-4', className)}>
      <MyCalendarList items={items} today={now} />
      <Link href="/agenda" className={cn(buttonVariants({ variant: 'outline' }), 'h-11')}>
        <CalendarPlus aria-hidden /> Adicionar compromisso
      </Link>
      {canSwap ? (
        <Button variant="outline" className="h-11" onClick={() => setSwapOpen(true)}>
          <Repeat aria-hidden /> Registrar troca
        </Button>
      ) : null}
      <RegisterSwapDialog open={swapOpen} onOpenChange={setSwapOpen} />
    </div>
  );
}
