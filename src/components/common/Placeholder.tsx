import { Construction } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { EmptyState } from './EmptyState';
import { PageHeader } from './PageHeader';

export interface PlaceholderProps extends Omit<ComponentProps<'div'>, 'title'> {
  title: string;
  subtitle?: string;
  back?: string | boolean;
}

/** Página em construção. Os agentes das telas substituem o uso disto pelo conteúdo real. */
export function Placeholder({ title, subtitle, back, className, ...props }: PlaceholderProps) {
  return (
    <div data-slot="placeholder" {...props} className={cn(className)}>
      <PageHeader title={title} subtitle={subtitle} back={back} />
      <EmptyState icon={Construction} title="Em construção" description="Esta tela ainda será implementada." />
    </div>
  );
}
