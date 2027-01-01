import { CalendarPlus, CalendarSync, Lock } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import type { LandingItem } from './landingContent';
import { LandingIconCard } from './LandingIconCard';
import { LandingSection, type LandingSectionProps } from './LandingSection';

const POINTS: LandingItem[] = [
  {
    icon: CalendarPlus,
    title: 'Anote o que precisar',
    text: 'Consulta, aula, aniversário da família: cadastre seus compromissos e veja tudo junto com os plantões. Se algo cair no mesmo horário de uma troca ou extra, o app avisa antes de você aceitar.',
    tone: 'personal',
  },
  {
    icon: CalendarSync,
    title: 'Conecte com o Google Agenda',
    text: 'Traga para o app os compromissos da sua agenda principal do Google, sem cadastrar tudo à mão. O app só lê: nada é escrito no seu Google.',
    tone: 'night',
  },
  {
    icon: Lock,
    title: 'Visível só para você',
    text: 'Seus compromissos, os do Google Agenda e as escalas que você cadastra sozinho ficam guardados só para você. Ninguém mais vê, nem o gestor.',
    tone: 'ok',
  },
];

const LINK = 'font-medium text-foreground underline underline-offset-4';

/** Agenda pessoal junto com os plantões (compromissos + Google Agenda), com privacidade e links legais. */
export function LandingPrivacy({ className, classNames, ...props }: LandingSectionProps) {
  return (
    <LandingSection
      id="agenda"
      data-slot="landing-privacy"
      title="Plantão e vida pessoal na mesma agenda"
      subtitle="Concilie a escala com tudo o que acontece fora do hospital, com total privacidade."
      classNames={classNames}
      {...props}
      className={cn(className)}
    >
      <ul className="grid gap-4 md:grid-cols-3">
        {POINTS.map((item) => (
          <LandingIconCard key={item.title} item={item} />
        ))}
      </ul>
      <div data-slot="landing-google-why" className="mt-8 space-y-2 rounded-2xl border bg-card p-5 text-sm">
        <h3 className="font-display text-lg font-bold">Por que pedimos sua conta Google</h3>
        <p>
          Entrar com o Google é opcional: você também pode usar e-mail e senha. Quem escolhe o Google entra sem criar
          senha, e para isso recebemos seu nome, e-mail e foto de perfil.
        </p>
        <p>
          Só se você ligar a integração com o Google Agenda, o Meu Plantão também lê o título, o horário e se é o dia
          todo dos eventos da sua agenda principal (somente leitura, com a permissão calendar.events.readonly), para
          mostrá-los junto com os plantões. O app não escreve nada no seu Google. Esses eventos ficam visíveis só para
          você, não são vendidos nem usados para publicidade, e você pode desligar a integração quando quiser, apagando
          o que trouxemos.
        </p>
      </div>
      <p className="mt-6 text-sm text-muted-foreground">
        Veja os detalhes na{' '}
        <Link href="/privacy-policy" className={LINK}>
          Política de Privacidade
        </Link>{' '}
        e nos{' '}
        <Link href="/terms-of-service" className={LINK}>
          Termos de Uso
        </Link>
        .
      </p>
    </LandingSection>
  );
}
