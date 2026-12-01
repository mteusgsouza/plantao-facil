import type { ComponentProps } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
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

export function GoogleButton({ children, className, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      data-slot="google-button"
      {...props}
      className={cn(
        buttonVariants({ variant: 'outline' }),
        'h-12 w-full gap-3 rounded-xl text-base font-medium shadow-sm',
        className,
      )}
    >
      <GoogleLogo />
      {children}
    </Link>
  );
}
