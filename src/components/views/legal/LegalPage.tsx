import Link from 'next/link';
import type { ComponentProps } from 'react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { cn } from '@/lib/utils';
import { LAST_UPDATED, LEGAL_CONTACT_EMAIL, PRIVACY_PATH, TERMS_PATH, type LegalSection } from './legalInfo';

export interface LegalPageProps extends Omit<ComponentProps<'main'>, 'title'> {
  title: string;
  /** Resumo em linguagem simples (caixa no topo). */
  summary?: React.ReactNode;
  sections: LegalSection[];
  /** Qual página está aberta; o rodapé linka para a outra. */
  current: 'privacy' | 'terms';
  classNames?: Partial<Record<'root' | 'header' | 'summary' | 'toc' | 'section' | 'footer', string>>;
}

const LINK = 'font-medium text-foreground underline underline-offset-4';

/** Estrutura das páginas públicas de texto legal: topo com a marca, título, sumário, seções e rodapé. */
export function LegalPage({ title, summary, sections, current, className, classNames, ...props }: LegalPageProps) {
  const other =
    current === 'privacy'
      ? { href: TERMS_PATH, label: 'Termos de Uso' }
      : { href: PRIVACY_PATH, label: 'Política de Privacidade' };
  return (
    <main data-slot="legal-page" {...props} className={cn('min-h-dvh bg-background', classNames?.root, className)}>
      <header data-slot="legal-header" className={cn('border-b bg-card', classNames?.header)}>
        <div className="mx-auto flex max-w-2xl items-center px-4 py-3">
          <Link href="/login" aria-label="Ir para o Meu Plantão" className="inline-flex min-h-11 items-center">
            <BrandLogo size="md" />
          </Link>
        </div>
      </header>
      <div className="mx-auto max-w-2xl space-y-8 px-4 py-8">
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-bold tracking-tight text-balance">{title}</h1>
          <p className="text-sm text-muted-foreground">Última atualização: {LAST_UPDATED}</p>
        </div>
        {summary ? (
          <aside
            data-slot="legal-summary"
            className={cn('space-y-2 rounded-xl border bg-card p-4', classNames?.summary)}
          >
            <h2 className="font-display text-base font-bold">Resumo em linguagem simples</h2>
            <div className="space-y-2 text-sm leading-relaxed">{summary}</div>
          </aside>
        ) : null}
        <nav data-slot="legal-toc" aria-label="Neste documento" className={cn('space-y-2', classNames?.toc)}>
          <p className="text-sm font-medium">Neste documento</p>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="underline-offset-4 hover:text-foreground hover:underline">
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        {sections.map((s, i) => (
          <section
            key={s.id}
            id={s.id}
            data-slot="legal-section"
            className={cn('scroll-mt-4 space-y-3', classNames?.section)}
          >
            <h2 className="font-display text-xl font-bold tracking-tight">
              <span className="num">{i + 1}.</span> {s.title}
            </h2>
            <div className="space-y-3 text-sm leading-relaxed [&_a]:font-medium [&_a]:underline [&_a]:underline-offset-4 [&_h3]:pt-2 [&_h3]:font-display [&_h3]:text-base [&_h3]:font-bold [&_li]:pl-1 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
              {s.body}
            </div>
          </section>
        ))}
        <footer
          data-slot="legal-footer"
          className={cn('space-y-2 border-t pt-6 text-sm text-muted-foreground', classNames?.footer)}
        >
          <p>
            <Link href={other.href} className={LINK}>
              {other.label}
            </Link>
            {' · '}
            <Link href="/login" className={LINK}>
              Voltar ao app
            </Link>
          </p>
          <p>
            Contato:{' '}
            <a href={`mailto:${LEGAL_CONTACT_EMAIL}`} className={LINK}>
              {LEGAL_CONTACT_EMAIL}
            </a>
          </p>
        </footer>
      </div>
    </main>
  );
}
