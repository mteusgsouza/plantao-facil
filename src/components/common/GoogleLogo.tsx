import Image from 'next/image';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** Logo "G" do Google (cores da marca ficam em `public/google-g.svg`, fora dos tokens do tema). */
export function GoogleLogo({ className, ...props }: Omit<ComponentProps<typeof Image>, 'src' | 'alt'>) {
  return (
    <Image
      data-slot="google-logo"
      src="/google-g.svg"
      alt=""
      aria-hidden
      width={20}
      height={20}
      {...props}
      className={cn('size-5', className)}
    />
  );
}
