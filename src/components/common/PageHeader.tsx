'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  /** Elemento à direita (botões, etc.) */
  action?: ReactNode;
  /** Mostra botão voltar: string = link fixo; true = router.back() */
  back?: string | boolean;
  className?: string;
}

export function PageHeader({ title, subtitle, action, back, className }: PageHeaderProps) {
  const router = useRouter();
  return (
    <div className={cn('flex items-start gap-2 pb-4', className)}>
      {back ? (
        typeof back === 'string' ? (
          <Link href={back} aria-label="Voltar" className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), '-ml-2 mt-0.5')}>
            <ArrowLeft />
          </Link>
        ) : (
          <Button variant="ghost" size="icon" aria-label="Voltar" className="-ml-2 mt-0.5" onClick={() => router.back()}>
            <ArrowLeft />
          </Button>
        )
      ) : null}
      <div className="min-w-0 flex-1">
        <h1 className="font-display truncate text-xl font-bold leading-tight tracking-tight">{title}</h1>
        {subtitle ? <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p> : null}
      </div>
      {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
    </div>
  );
}
