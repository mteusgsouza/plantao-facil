# Fase 2 · Leva C — store e telas usando os grupos reais

Leia antes: `docs/briefs/fase-2-grupos.md` (contrato da fase), `CLAUDE.md`, `AGENTS.md`, `docs/regras.md` (G-04…G-08,
A-09), `src/lib/groups/**` (pronto: `mergeRemote`, `api.ts`, `ids.ts`, `groupFromInvite`), `src/lib/mock/store.tsx`.
Windows, Bash tool. Não faça commit.

## Decisões (já tomadas pelo orquestrador)

- **Com sessão, grupo novo é sempre remoto.** Sem sessão (não deveria ocorrer, o proxy exige login) cai no mock.
- **Convite:** o código é procurado no Supabase (`findGroupByInviteRemote`). Só em `isLocalDev` (`src/lib/env.ts`),
  sem resultado remoto, procura também nos grupos de exemplo do mock (`findGroupByInvite(state.groups, …)`).
- **Mudança de escala em grupo remoto aplica direto** (como o gerente faz hoje), porque escalas ainda são locais e o
  gerente não veria o pedido em outro aparelho. O pedido com aprovação (G-05) volta na Fase 3. Grupo do mock: como hoje.
- **Pedido de entrada em grupo remoto** vai para o Supabase (`requestJoinRemote(code, draft)`); aprovar/recusar e
  cancelar também. "Simular aprovação/recusa" (`PendingJoinNotice`) só aparece para grupos do mock.
- "Começar do zero" e "Carregar dados de exemplo" não podem sumir com os grupos reais: depois de trocar o estado,
  reaplique o último snapshot remoto.

## Tarefas

1. **Sincronização** — hook `useRemoteGroupsSync` (em `src/lib/groups/useRemoteGroupsSync.ts`) montado uma vez dentro
   do `MockStoreProvider` (ou num componente `RemoteGroupsSync` renderizado por ele): pega o usuário do Supabase
   (`auth.getUser` + `onAuthStateChange`), busca `fetchSnapshot()` e aplica no store; busca de novo ao voltar o foco
   (`visibilitychange`/`focus`) e a cada 60 s com a aba visível. Erro de rede: mantém o estado e não quebra a tela.
   O store guarda o último `{ snapshot, authUserId }` e expõe `refreshRemote(): Promise<void>` e `remoteReady:
boolean` (true depois da primeira busca com sessão, ou logo se não houver sessão).
2. **Store** (`src/lib/mock/store.tsx` já está perto de 250 linhas: extraia as ações remotas para um arquivo novo,
   p.ex. `src/lib/mock/remoteActions.ts`, sem lógica de negócio — a lógica pura fica em `src/lib/groups/`). Estas ações
   passam a ser **assíncronas** (`Promise`), decidindo mock × remoto pelo grupo (`Group.remote`) ou pela sessão:
   - `createGroup(input) → Promise<string>`: remoto com cor = próxima cor livre (reaproveite a lógica de
     `actions/groups.ts`, exportando o helper em vez de duplicar); depois `refreshRemote()` e grupo ativo = novo id.
   - `requestPattern(input & { inviteCode?: string }) → Promise<{ id; applied; error? }>`: `join` em grupo remoto →
     `requestJoinRemote`; `change` em grupo remoto → `createPattern` local direto (`applied: true`).
   - `cancelPatternRequest(id) → Promise<ActionResult>`, `decidePattern(id, input) → Promise<ActionResult>`,
     `setMemberRole(...) → Promise<ActionResult>`, `updateGroup(...) → Promise<ActionResult>`: remoto quando o
     pedido/grupo é remoto (traduza `u1` → uuid com `toRemoteUserId`); senão mock como hoje (`{ ok: true }`).
     Erros do Supabase voltam como `{ ok: false, error }` com a mensagem do banco.
3. **Telas** (ajuste mínimo, mantendo visual): `useOnboarding` (busca do convite com debounce ~300 ms, estado
   "procurando…", mensagem de G-08 quando não acha; `invite` com `memberCount`/`managerName` do remoto; `confirmGroup`
   assíncrono com botão desabilitado enquanto cria e `toast.error` em falha; pré-preenche o código vindo de
   `?code=` na URL), `OnboardingView` (passa `&code=<código>` para `/escala/nova` ao entrar por convite),
   `useScheduleWizard` (com `join` e `code` na URL: busca o grupo pelo código e usa `groupFromInvite` como grupo
   convidado; `save` assíncrono enviando `inviteCode`), `usePatternDecision`, `PendingJoinNotice(s)`,
   `MyScheduleView`, `MembersList`, `GroupSettingsForm` (aguardam a Promise, mostram erro com `toast.error`, evitam
   clique duplo) e `InviteDialog` (link real: `${window.location.origin}/onboarding?code=<código>`).
   Atenção a Next 16: `useSearchParams` só dentro de `<Suspense>` (veja como `/escala/nova` já faz).
4. **Testes**: o que for lógica nova em `src/lib/**` tem teste Vitest. Ajuste os testes existentes que quebrarem com
   as assinaturas novas.

## Verificação

- `npm run check` inteiro passando (rode `npx prettier --write` nos arquivos tocados).
- O dev server pode estar rodando em http://localhost:3111 (não inicie outro, não rode `npm run build`). As rotas
  exigem login, então confira só que `/login` responde 200 e que não há erro de compilação nos logs/tsc.
- Relatório final: arquivos tocados, assinaturas novas do store, qualquer desvio e o que não deu para verificar.
