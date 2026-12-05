# Estado — Meu Plantão (escala-agenda)

Atualizado: 2026-12-01

## Objetivo

PWA de escalas de plantão para equipes de saúde. Fase 0 = mock navegável só front-end (`src/lib/mock/`) para o
usuário validar as telas; depois Fase 1+ com Supabase (Auth Google, RLS, pg_cron, Web Push, Google Agenda).

## Onde estamos

- **Mock (Fase 0) aprovado pelo usuário em 2026-12-01** como primeira versão do layout (regras A-01/A-02).
- **Fase 1 começando:** o usuário já conectou o Supabase com Auth do Google (projeto `gvdkfwhzobtyyppxrbhl`,
  provavelmente via integração Vercel; OAuth configurado no Google Cloud com a callback do Supabase). Backend = Supabase
  (regra A-07). Implementação delegada a um agente Sonnet (fork desta sessão).
- **Fase 1 · etapa 1 (branch `fase-1-auth`):** login real com Google, `/auth/callback`, `src/proxy.ts` protegendo as
  rotas, "Sair", migration de `profiles` (trigger + RLS) e nome/e-mail/foto reais em Mais e no onboarding (A-08,
  A-09). Falta o usuário aplicar a migration e fazer o login completo para confirmar. Próximas etapas: grupos,
  membros e escalas no banco (tabelas do plano, seção 2), trocando o mock tela a tela.
- Últimas levas do mock: tela de entrada com a logo, tema Sistema/Claro/Escuro, bloco "Para você responder", entrada
  no grupo com aprovação do gerente, "Minha escala" com pedido de mudança, horário flexível por pessoa (P-08) e
  textos sem os termos banidos (L-02).

## Onde ler (não duplicar aqui)

- `CLAUDE.md` — quality gates, limites, padrão de componentes. Obrigatório.
- `docs/regras.md` — regras de produto (ids `M-`, `L-`, `P-`, `D-`, `T-`, `E-`, `G-`, `V-`, `N-`, `C-`, `A-`) e
  **Horizonte de melhorias** (`H-01` quality gate de testes, `H-02` cores da marca na UI, `H-03` PWA offline).
  Revisar a regra no mesmo commit de qualquer mudança que a afete.
- `README.md` — contratos: store, seletores, componentes, rotas, seed.
- Plano original (fases 1–10, modelo de dados, RLS, notificações):
  `~/.claude/plans/quero-criar-um-app-site-hazy-candle-of-b43b3ee3-064d-4ac5-9c26-9376c5e32846.md` (fora do repo;
  stack lá diz Next 15 e FullCalendar — o real é Next 16 e grade própria `MonthGrid`).
- Histórico: `git log --oneline` (mensagens em pt-BR explicam cada leva).

## Decisões desta rodada

- **Logo 5 (dia/noite dentro do calendário)** — usuário ficou entre "pulso na agenda" e esta; escolhida por
  diferenciar e contar o que o app faz. Fontes em `assets/brand/`, gerar com `node scripts/build-icons.mjs`
  (usa `sharp`, que vem com o Next). Nunca editar PNG à mão.
- **Cores da UI continuam azul/índigo** — trazer âmbar/marinho mudaria o app inteiro; fica em `H-02` até pedido.
- **Termo banido da UI e do projeto** — usuários não entendiam o termo antigo de "24h (07h → 07h)". Agora `doubleWarning` em
  `lib/schedule/doubles.ts` gera "Você vai emendar com seu plantão diurno: 24h seguidas, de seg 07h até ter 07h".
  Selo "24h" no calendário continua.
- **TZ fixo nos testes** (`process.env.TZ` em `vitest.config.mts`) — testes usam `new Date(y,m,d,h)`; em vez de
  reescrever todos, fixou-se o fuso do projeto. Robustez real fica em `H-01`.
- **Regras longas em arquivo próprio** (`docs/regras.md`) referenciado no CLAUDE.md, a pedido do usuário.

## Restrições do usuário

- Opus planeja/revisa; **subagentes Sonnet escrevem o código** com briefs autocontidos; paralelo só em pastas
  disjuntas (memória do usuário + regra A-03).
- `npm run check` antes de commit; pre-push roda de novo. Commit/push só quando o usuário pedir.
- Mensagens de commit em pt-BR, com `Co-Authored-By` do Claude.
- Outra sessão pode estar trabalhando na mesma pasta (já aconteceu: commitou o `favicon.ico` junto com
  transferências). Antes de commitar, conferir `git status` e não misturar trabalho alheio.

## Ambiente

- Windows; dev server em `http://localhost:3111` (`.claude/launch.json` "web"). Se já houver um `next dev` na pasta,
  o Next recusa um segundo — use o existente.
- `gh` não está instalado: status do CI só pela aba Actions do GitHub (`mteusgsouza/plantao-facil`).
- Hoje = relógio real (`lib/clock`); seed e testes usam 2026-12-01 09:00 (`SEED_NOW`); usuário atual `u1`; `localStorage` `escala-mock-v11`.

## Já tentado, não funcionou

- `sed` com `\n` para trocar `console.log` no script quebrou a string (virou quebra de linha real) — editar com Edit.
- `preview_start` com outro `next dev` já ativo na pasta: sai com código 1.

## Próximos passos

1. Usuário validar o mock completo no navegador (375px e desktop) e listar ajustes — nada pendente no meio.
2. Itens do horizonte, quando o usuário pedir: `H-01` (CI em vários fusos, lint contra `new Date(y,m,d,h)` em teste,
   testes de componente, e2e Playwright, shuffle), `H-02`, `H-03`.
3. Aprovado o mock → Fase 1 do plano: `supabase init`, login Google, perfil; migrar telas do mock aos poucos
   (migrations/RLS numa leva de fundação com revisão rigorosa).
