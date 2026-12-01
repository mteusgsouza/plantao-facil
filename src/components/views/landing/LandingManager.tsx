import { ShieldAlert } from 'lucide-react';
import { LevelBadge } from '@/components/common/StatusBadge';
import { StaffingMiniBar } from '@/components/staffing/StaffingMiniBar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { MANAGER_BENEFITS } from './landingContent';
import { LandingCtaButton } from './LandingCtaButton';
import { LandingIconCard } from './LandingIconCard';
import { LandingSection, type LandingSectionProps } from './LandingSection';

/** Prévia estática da lotação de hoje (dados fictícios): turno do dia completo, noite com falta. */
function StaffingPreview() {
  return (
    <Card data-slot="landing-manager-preview" className="w-full">
      <CardHeader>
        <CardTitle className="font-display text-lg">Quem está de plantão hoje</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="font-medium">Diurno · 7h às 19h</span>
            <LevelBadge level="ok" />
          </div>
          <StaffingMiniBar
            period="day"
            staffing={{ count: 4, min: 4, level: 'ok' }}
            className="gap-2"
            classNames={{ count: 'inline' }}
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="font-medium">Noturno · 19h às 7h</span>
            <LevelBadge level="critical">Faltam 2</LevelBadge>
          </div>
          <StaffingMiniBar
            period="night"
            staffing={{ count: 2, min: 4, level: 'critical' }}
            className="gap-2"
            classNames={{ count: 'inline' }}
          />
        </div>
        <p className="tone-critical flex items-start gap-2 rounded-xl border p-3 text-sm">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          Faltam 2 pessoas no noturno. Chame quem está de folga.
        </p>
      </CardContent>
    </Card>
  );
}

/** Seção de destaque para o gestor: benefícios, prévia da lotação e convite para criar o grupo. */
export function LandingManager({ className, classNames, ...props }: LandingSectionProps) {
  return (
    <LandingSection
      id="gestor"
      data-slot="landing-manager"
      title="Para o gestor: menos ligação, escala sempre completa"
      subtitle="Veja quem está de plantão, aprove pedidos com um toque e deixe a equipe resolver as trocas entre si."
      classNames={{ ...classNames, root: cn('border-y bg-muted/40', classNames?.root) }}
      {...props}
      className={cn(className)}
    >
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_20rem]">
        <ul className="grid gap-4 sm:grid-cols-2">
          {MANAGER_BENEFITS.map((item) => (
            <LandingIconCard key={item.title} item={item} className="flex-col" />
          ))}
        </ul>
        <div className="space-y-6 lg:sticky lg:top-24">
          <StaffingPreview />
          <LandingCtaButton className="w-full">Criar meu grupo grátis</LandingCtaButton>
        </div>
      </div>
    </LandingSection>
  );
}
