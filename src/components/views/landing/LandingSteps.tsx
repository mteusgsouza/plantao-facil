import { cn } from '@/lib/utils';
import { STEPS } from './landingContent';
import { LandingSection, type LandingSectionProps } from './LandingSection';

/** Três passos para começar, com a promessa de facilidade. */
export function LandingSteps({ className, classNames, ...props }: LandingSectionProps) {
  return (
    <LandingSection
      id="como-funciona"
      data-slot="landing-steps"
      title="Comece em 3 passos"
      subtitle="Em menos de 2 minutos sua escala está no calendário."
      classNames={classNames}
      {...props}
      className={cn(className)}
    >
      <ol className="grid gap-6 md:grid-cols-3">
        {STEPS.map(({ title, text }, i) => (
          <li key={title} data-slot="landing-step" className="flex items-start gap-4 md:flex-col">
            <span
              aria-hidden
              className="font-display text-6xl leading-none font-extrabold text-brand/80 num md:text-7xl"
            >
              {i + 1}
            </span>
            <div className="space-y-1">
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="text-muted-foreground">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </LandingSection>
  );
}
