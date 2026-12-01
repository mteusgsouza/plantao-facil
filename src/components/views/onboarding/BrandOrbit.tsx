import { Moon, Sun } from 'lucide-react';
import type { ComponentProps } from 'react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { cn } from '@/lib/utils';

export interface BrandOrbitProps extends ComponentProps<'div'> {
  classNames?: Partial<Record<'root' | 'halo' | 'ring' | 'logo' | 'sun' | 'moon', string>>;
}

const BADGE =
  'absolute top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border shadow-sm';

/** Logo grande no centro de uma órbita com sol e lua: o ciclo dia/noite do plantão, como na marca. */
export function BrandOrbit({ className, classNames, ...props }: BrandOrbitProps) {
  return (
    <div
      data-slot="brand-orbit"
      aria-hidden
      {...props}
      className={cn('relative flex size-48 items-center justify-center', classNames?.root, className)}
    >
      <div
        data-slot="brand-orbit-halo"
        className={cn(
          'absolute inset-8 rounded-full bg-gradient-to-r from-day-icon/45 to-night-icon/45 blur-2xl',
          classNames?.halo,
        )}
      />
      <div
        data-slot="brand-orbit-ring"
        className={cn('absolute inset-1 rounded-full border border-dashed border-border', classNames?.ring)}
      />
      <BrandLogo
        size="xl"
        showWordmark={false}
        classNames={{ mark: cn('shadow-xl ring-1 ring-border', classNames?.logo) }}
        className="relative"
      />
      <span data-slot="brand-orbit-sun" className={cn(BADGE, 'tone-day -left-4', classNames?.sun)}>
        <Sun className="size-5" />
      </span>
      <span data-slot="brand-orbit-moon" className={cn(BADGE, 'tone-night -right-4', classNames?.moon)}>
        <Moon className="size-5" />
      </span>
    </div>
  );
}
