@AGENTS.md

# Escala — regras do projeto

App PWA **Meu Plantão** — escalas de plantão (Next.js 16 + React 19 + Tailwind v4 + shadcn base-nova). Roda no Supabase (login Google, RLS, RPCs, Edge Functions); `src/lib/mock/` é só o store local da UI (snapshot do Supabase mesclado), sem dados de exemplo. Plano completo: `docs/` e README.

## Regras de produto e decisões

**Leia `docs/regras.md` antes de mudar comportamento, textos ou visual.** Lá estão as regras de produto e as decisões já tomadas, cada uma com id (`L-02`, `T-05`…): marca, linguagem, plantões, emenda, trocas, privacidade, notificações e calendário.

- Mudou algo que interfere com uma regra → **revise a regra no mesmo commit**: atualize o texto, ou registre a nova decisão e mova a antiga para "Decisões substituídas". Código e regra nunca divergem.
- Mudança que contraria uma regra sem pedido explícito do usuário → pergunte antes.
- Decisão nova tomada com o usuário → registre em `docs/regras.md` no mesmo commit da implementação.

## Quality gates (obrigatórios antes de commit)

- `npm run check` precisa passar: `typecheck` → `lint` (inclui limites abaixo) → `format:check` (Prettier) → `test:coverage` (thresholds em `src/lib`: 80% lines/functions/statements, 70% branches) → `dup` (jscpd, <3%). Hooks: pre-commit = lint-staged; pre-push = `npm run check`; CI roda `check` + `build`. Regras locais em `eslint-rules/` (`component-accepts-classname`); fronteira entre áreas de `views/` e cores hardcoded também são erros de lint.
- Nada de `eslint-disable` / `@ts-ignore` / `@ts-expect-error` sem comentário explicando o porquê.
- Limites (ESLint, erro):
  - **Arquivo ≤ 250 linhas** (sem contar linhas em branco e comentários). Exceções: `src/components/ui/**` (gerado pelo shadcn), `*.test.ts(x)`, `src/lib/mock/seed.ts`.
  - **Função/componente ≤ 120 linhas**, complexidade ciclomática ≤ 15, aninhamento ≤ 4, ≤ 4 parâmetros (use objeto).
  - Passou do limite → extraia subcomponente, hook (`useXxx`) ou helper puro. Não “espremer” linhas.
- Lógica de domínio fica em `src/lib/**` como funções puras com testes Vitest. Componentes não calculam regra de negócio.

## Reutilização de componentes

- **Antes de criar um componente, procure** em `src/components/{ui,common,shift,staffing,calendar}` e em `src/components/views/**`. Se algo parecido existe, estenda (prop/variant) em vez de duplicar.
- Hierarquia:
  - `components/ui/` — primitivos shadcn (não editar à mão salvo ajuste de tema; regenerar com `npx shadcn`).
  - `components/common/` e `components/shift/`, `components/staffing/` (lotação: barra, contagem, bolinha de nível), `components/calendar/` — blocos reutilizáveis do domínio (avatar, badge, chip, card, grade de mês, campo de formulário, linha de configuração, controle segmentado…).
  - `components/views/<área>/` — composição de tela. Não pode ser importado por outra área; se duas áreas precisam, promova para `common/`.
- Um componente usado em 2+ lugares **deve** morar fora de `views/`.
- Não recrie primitivos dentro de telas (botão, card, badge, dialog, segmented control, skeleton, empty state). Use os existentes.

## Todo componente é estilizável

Todo componente em `src/components/**` (exceto `ui/`, que já segue o padrão) deve:

1. Aceitar `className` e aplicá-lo **por último** no elemento raiz via `cn(...)`, para que quem usa possa sobrescrever.
2. Repassar o resto das props nativas do elemento raiz (`...props` tipado com `React.ComponentProps<'div'>` ou do elemento real), incluindo `ref` (React 19: `ref` é prop normal).
3. Componentes com partes internas relevantes expõem `classNames?: Partial<Record<'root' | 'header' | ..., string>>` para estilizar cada parte, e marcam cada parte com `data-slot="nome"`.
4. Variações visuais via props tipadas (`variant`, `size`, `tone`) — preferir `cva` (class-variance-authority) quando houver mais de uma dimensão.
5. Nunca cores hardcoded (`text-amber-500`, `#hex`, `oklch(...)` inline): use tokens (`tone-*`, `--grp-*`, `--brand`, `bg-card`, `text-muted-foreground`…) definidos em `globals.css` / `src/lib/ui/colors.ts`. Tudo precisa funcionar em claro e escuro.
6. Estados visuais por `data-*` (`data-state`, `data-selected`, `data-today`) em vez de só classes condicionais, para permitir estilização externa.

## Outras convenções

- UI em pt-BR; mobile-first (375px) sem rolagem horizontal; alvos de toque ≥ 44px.
- Números/horários com a classe `.num`; títulos com `font-display`.
- Datas: `date-fns` + helpers de `src/lib/format.ts`; fuso America/Sao_Paulo.
- Páginas em `src/app/**/page.tsx` são finas: só montam a view.
- Escala pessoal (P-09, V-08) é um grupo oculto `kind = 'personal'`: toda tela ou ação de grupo (seletor, gerente, trocas, extras, membros) usa `teamGroupsForUser`/`isPersonalGroupId`, nunca `groupsForUser`, que inclui as pessoais.
- Migration nova: teste antes no Supabase local (`npx supabase test db`); nada em produção (`--remote`, `db push`) sem aprovação explícita do usuário.
