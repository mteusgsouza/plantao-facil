import { cn } from '@/lib/utils';
import { FEATURES } from './landingContent';
import { LandingIconCard } from './LandingIconCard';
import { LandingSection, type LandingSectionProps } from './LandingSection';

/** Funcionalidades para quem trabalha em plantão. */
export function LandingFeatures({ className, classNames, ...props }: LandingSectionProps) {
  return (
    <LandingSection
      id="funcionalidades"
      data-slot="landing-features"
      title="Tudo o que a equipe precisa"
      subtitle="Do primeiro plantão do mês à troca de última hora, sem sair do celular."
      classNames={classNames}
      {...props}
      className={cn(className)}
    >
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((item) => (
          <LandingIconCard key={item.title} item={item} className="flex-col" />
        ))}
      </ul>
    </LandingSection>
  );
}
