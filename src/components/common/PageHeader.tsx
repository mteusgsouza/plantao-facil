'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface PageHeaderProps extends Omit<ComponentProps<'div'>, 'title'> {
  title: string;
  subtitle?: string;
  /** Elemento à direita (botões, etc.) */
  action?: ReactNode;
  /** Mostra botão voltar: string = link fixo; true = router.back() */
  back?: string | boolean;
  classNames?: Partial<Record<'root' | 'back' | 'title' | 'subtitle' | 'actions', string>>;
}

const BACK_CLASS = 'mt-0.5 -ml-2';

function BackButton({ back, className }: { back: string | boolean; className?: string }) {
  const router = useRouter();
  if (typeof back === 'string')
    return (
      <Link
        data-slot="page-header-back"
        href={back}
        aria-label="Voltar"
        className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), BACK_CLASS, className)}
      >
        <ArrowLeft />
      </Link>
    );
  return (
    <Button
      data-slot="page-header-back"
      variant="ghost"
      size="icon"
      aria-label="Voltar"
      className={cn(BACK_CLASS, className)}
      onClick={() => router.back()}
    >
      <ArrowLeft />
    </Button>
  );
}

export function PageHeader({ title, subtitle, action, back, className, classNames, ...props }: PageHeaderProps) {
  return (
    <div data-slot="page-header" {...props} className={cn('flex items-start gap-2 pb-4', classNames?.root, className)}>
      {back ? <BackButton back={back} className={classNames?.back} /> : null}
      <div className="min-w-0 flex-1">
        <h1
          data-slot="page-header-title"
          className={cn('truncate font-display text-xl leading-tight font-bold tracking-tight', classNames?.title)}
        >
          {title}
        </h1>
        {subtitle ? (
          <p
            data-slot="page-header-subtitle"
            className={cn('mt-0.5 text-sm text-muted-foreground', classNames?.subtitle)}
          >
            {subtitle}
          </p>
        ) : null}
      </div>
      {action ? (
        <div data-slot="page-header-actions" className={cn('flex shrink-0 items-center gap-2', classNames?.actions)}>
          {action}
        </div>
      ) : null}
    </div>
  );
}
