# Leva "gates nas telas" — regras comuns

Projeto F:\apps\escala-agenda. Leia `CLAUDE.md` (regras e quality gates — siga à risca) e a seção Componentes do `README.md` (padrão de estilização, assinaturas novas de `isAvailable`, `shiftsForUser`, `monthlyStats`, `computeShiftReminder`, `PageSkeleton variant`). Windows, Bash tool. Dev server em http://localhost:3111 (não pare, não rode build). Não commite.

Objetivo: zerar os erros de `npx eslint` nos SEUS arquivos sem mudar comportamento nem visual (exceto melhorias pedidas no seu brief).

- **Outros 2 agentes trabalham em paralelo** em outras pastas. Edite só os arquivos do seu escopo. NÃO edite `src/lib/**`, `src/components/{ui,common,shift,calendar,shell}/**`, `eslint.config.mjs`, `package.json`, `globals.css`. Se precisar mudar algo compartilhado, contorne localmente e relate.
- Arquivo > 250 linhas, função > 120, complexidade > 15, > 4 params: extraia subcomponentes para arquivos próprios na sua pasta `views/<área>/`, hooks `useXxx` para estado/derivações, e helpers puros. Nada de espremer linhas ou desligar regra.
- Todo componente exportado (exceto o `*View` raiz da tela) aceita `className` aplicado por último via `cn` e repassa `...props` ao raiz; partes internas relevantes com `data-slot`; estados via `data-*`.
- Antes de criar componente novo, procure em `src/components/{ui,common,shift,calendar}`. Se o que você extrair for genérico e útil a outras áreas, NÃO o coloque em `common/` agora (conflito) — liste no relatório como candidato a promoção.
- Sem cores hardcoded: use tokens (`tone-*`, `text-on-solid`, `--grp-*`, `--brand`, `bg-card`…).
- `eslint-disable` só com `-- motivo`.
- Rode `npx prettier --write` nos arquivos que tocar.

Verificação: `npm run typecheck`, `npx eslint <seus arquivos/pastas>` limpo, `npm test`. Abra suas rotas no navegador (mcp__Claude_Browser__*; se o painel estiver oculto use read_page/javascript para checar) em 375px e confirme que funcionam como antes (fluxos principais clicando). Relate curto: arquivos criados/divididos, candidatos a promoção para `common/`, pendências.
