# Leva B — regras comuns para todos os agentes de telas

Projeto: mock navegável (só front-end, dados falsos) de um PWA de escalas de plantão, pt-BR. Pasta `F:\apps\escala-agenda`. Windows, use o Bash tool (Git Bash).

**Leia antes de começar:** `README.md` (contratos), `src/lib/types.ts`, `src/lib/mock/store.tsx`, `src/lib/mock/selectors.ts`, `src/lib/format.ts`, `src/lib/ui/colors.ts`, `src/components/**` (componentes base) e `src/components/shell/nav.ts`.

## Domínio

Grupos de escala (UTI Adulto, Pronto-Socorro). Plantões 12h: diurno 07–19 (tom `day`, ícone sol), noturno 19–07 (tom `night`, ícone lua). Usuário atual `u1` (Mateus Lima) está nos dois grupos. Carla `u2` é gerente da UTI. "Hoje" = `now` do store (relógio real; só os dados de exemplo e os testes usam 2026-12-01 09:00). Escala recorrente (ex. 12x36). Trocas: A oferece seu plantão a B e marca plantões de B que pode cobrir em troca; B aceita escolhendo uma data ou recusa; aceito → ambos `swapped`, `originalUserId` preservado ("trocado com …"). Falta/atestado. Agenda pessoal é privada (gerente nunca vê detalhes, só "indisponível"). Gerente vê lotação (escalados × mínimo: ok/warn/critical) e convoca plantão extra entre quem está de folga e disponível. O toggle "Ver como: Membro/Gerente" fica no header (`viewAs`).

## Regras de trabalho (obrigatórias)

1. **Só edite os arquivos/pastas atribuídos a você.** Outros 3 agentes trabalham em paralelo. NÃO edite `src/lib/**` existente, `src/components/{calendar,shift,common,shell,ui}/**`, `src/app/layout.tsx`, `globals.css`, `package.json`. Não instale pacotes. Se precisar de algo novo, crie dentro da sua pasta de componentes (`src/components/views/<sua-área>/`) ou em arquivo novo listado no seu brief. Se achar que algo compartilhado precisa mudar (bug no store, seletor faltando), contorne localmente e **relate no final**.
2. Use o store (`useMockStore`) e as ações existentes — as telas devem ser **funcionais no mock** (ações mudam o estado e outras telas refletem). Respeite `hydrated` (mostre skeleton até hidratar).
3. Next 16 com `cacheComponents`: páginas que usam hooks de cliente devem ser componentes cliente; para params dinâmicos use `useParams()`; para query string use `useSearchParams()` dentro de `<Suspense>`.
4. shadcn aqui é estilo base-nova (`@base-ui/react`): use `render` em vez de `asChild`. Veja como os componentes em `src/components/ui/` são usados.
5. Visual: mobile-first (375px), sem rolagem horizontal; em `md+` aproveite largura (2 colunas, tabelas). Alvos de toque ≥ 44px. Use os tons de `colors.ts` / classes `tone-*`, a classe `.num` em horários/datas/números, `font-display` em títulos/números grandes. Tema claro e escuro devem funcionar. Textos em pt-BR naturais e curtos. Estados vazios com `EmptyState`. Use `PageHeader` no topo de cada tela. Toasts com `sonner` para confirmações.
6. Links entre telas (contrato):
   - Detalhe do plantão: `/plantao/<shiftId>`
   - Pedir troca de um plantão: `/trocas/nova?shift=<shiftId>`
   - Caixa de trocas: `/trocas` (aba via `?tab=recebidas|enviadas|historico`)
   - Cadastro de escala: `/escala/nova`
   - Extra do gerente: `/gerente/extra?date=YYYY-MM-DD&period=day|night`
   - Preferências: `/notificacoes/preferencias`
7. **Verificação:** o servidor dev JÁ está rodando em http://localhost:3111 — NÃO inicie outro e NÃO rode `npm run build` (conflita com os outros agentes). Rode `npx tsc --noEmit` e `npx eslint <seus arquivos>` até ficar limpo (erros de arquivos de outros agentes podem aparecer temporariamente — ignore-os, mas relate). Confira que suas rotas respondem 200 com `curl -s -o /dev/null -w "%{http_code}" http://localhost:3111/<rota>`.
8. Não faça commit.

## Relatório final

Arquivos criados, o que cada tela faz, ações do store usadas, qualquer contorno/limitação, e pedidos de mudança em arquivos compartilhados.
