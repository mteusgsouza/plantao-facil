import Image from 'next/image';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

const markVariants = cva('shrink-0 rounded-[22%]', {
  variants: { size: { sm: 'size-6', md: 'size-7', lg: 'size-10', xl: 'size-24' } },
  defaultVariants: { size: 'md' },
});

const wordmarkVariants = cva('font-display font-bold tracking-tight', {
  variants: { size: { sm: 'text-base', md: 'text-lg', lg: 'text-2xl', xl: 'text-4xl' } },
  defaultVariants: { size: 'md' },
});

const PIXELS = { sm: 24, md: 28, lg: 40, xl: 96 } as const;
const BRAND_NAME = 'Meu Plantão';

export interface BrandLogoProps extends Omit<ComponentProps<'span'>, 'children'>, VariantProps<typeof markVariants> {
  showWordmark?: boolean;
  classNames?: Partial<Record<'root' | 'mark' | 'wordmark', string>>;
}

/** Marca do app: ícone + "Meu Plantão". Sem o texto, o ícone ganha alt com o nome. */
export function BrandLogo({ size = 'md', showWordmark = true, className, classNames, ...props }: BrandLogoProps) {
  const px = PIXELS[size ?? 'md'];
  return (
    <span
      data-slot="brand-logo"
      {...props}
      className={cn('inline-flex items-center gap-2', classNames?.root, className)}
    >
      <Image
        data-slot="brand-logo-mark"
        src="/icon.svg"
        alt={showWordmark ? '' : BRAND_NAME}
        width={px}
        height={px}
        unoptimized
        className={cn(markVariants({ size }), classNames?.mark)}
      />
      {showWordmark && (
        <span data-slot="brand-logo-wordmark" className={cn(wordmarkVariants({ size }), classNames?.wordmark)}>
          {BRAND_NAME}
        </span>
      )}
    </span>
  );
}
