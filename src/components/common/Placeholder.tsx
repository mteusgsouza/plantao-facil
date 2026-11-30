import { Construction } from 'lucide-react';
import { EmptyState } from './EmptyState';
import { PageHeader } from './PageHeader';

/** Página em construção. Os agentes das telas substituem o uso disto pelo conteúdo real. */
export function Placeholder({ title, subtitle, back }: { title: string; subtitle?: string; back?: string | boolean }) {
  return (
    <div>
      <PageHeader title={title} subtitle={subtitle} back={back} />
      <EmptyState icon={Construction} title="Em construção" description="Esta tela ainda será implementada." />
    </div>
  );
}
