import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

// Cada mancha: posição, tamanho, cor e quanto ela se desloca (--drift-x/y, usados pelo keyframe backdrop-drift).
const blobVariants = cva('absolute rounded-full motion-reduce:animate-none', {
  variants: {
    blob: {
      day: '-top-32 -left-32 animate-backdrop-drift bg-day-icon',
      night: '-top-24 -right-32 animate-backdrop-drift-slow bg-night-icon',
      brand: 'top-1/2 left-1/3 animate-backdrop-drift-alt bg-brand',
    },
    intensity: {
      // Discreto: fundo de telas com conteúdo denso (login).
      subtle: 'size-80 blur-3xl',
      // Vivo: hero da landing, cor bem visível e movimento perceptível.
      vivid: 'size-[28rem] blur-[90px] md:size-[36rem]',
    },
  },
  compoundVariants: [
    { blob: 'day', intensity: 'subtle', className: 'opacity-20 [--drift-x:4rem] [--drift-y:3rem]' },
    { blob: 'night', intensity: 'subtle', className: 'opacity-25 [--drift-x:-3rem] [--drift-y:5rem]' },
    { blob: 'brand', intensity: 'subtle', className: 'opacity-15 [--drift-x:5rem] [--drift-y:-4rem]' },
    { blob: 'day', intensity: 'vivid', className: 'opacity-50 [--drift-x:14rem] [--drift-y:9rem]' },
    { blob: 'night', intensity: 'vivid', className: 'opacity-55 [--drift-x:-16rem] [--drift-y:12rem]' },
    { blob: 'brand', intensity: 'vivid', className: 'opacity-40 [--drift-x:12rem] [--drift-y:-10rem]' },
  ],
  defaultVariants: { intensity: 'subtle' },
});

const BLOBS = ['day', 'night', 'brand'] as const;

export interface AnimatedBackdropProps
  extends ComponentProps<'div'>, Pick<VariantProps<typeof blobVariants>, 'intensity'> {
  classNames?: Partial<Record<'root' | 'blobs' | 'gradient', string>>;
}

/** Fundo decorativo dia/noite: degradê com manchas de cor à deriva por cima. Fica atrás do conteúdo da seção. */
export function AnimatedBackdrop({ intensity = 'subtle', className, classNames, ...props }: AnimatedBackdropProps) {
  return (
    <div
      data-slot="animated-backdrop"
      data-intensity={intensity}
      aria-hidden
      {...props}
      className={cn('pointer-events-none absolute inset-0 -z-10 overflow-hidden', classNames?.root, className)}
    >
      {/* Degradê embaixo; as manchas vêm depois para não serem cobertas por ele. */}
      <div
        data-slot="animated-backdrop-gradient"
        className={cn(
          'absolute inset-0 bg-gradient-to-b from-day-soft/60 via-background to-night-soft/60',
          classNames?.gradient,
        )}
      />
      {BLOBS.map((blob) => (
        <div
          key={blob}
          data-slot="animated-backdrop-blob"
          data-blob={blob}
          className={cn(blobVariants({ blob, intensity }), classNames?.blobs)}
        />
      ))}
    </div>
  );
}
