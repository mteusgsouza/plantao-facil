# Brief — Escala individual (sem grupo)

> Pedido do usuário: "Quero que o usuário possa cadastrar sua escala individualmente, sem se juntar a um grupo.
> Atualmente ele só consegue entrando em um grupo."
>
> Plano para execução por subagente Sonnet com revisão Opus (A-03). Leia antes `CLAUDE.md`, `docs/regras.md` (P-01..P-08,
> G-04..G-09, V-01..V-07, N-01..N-07, C-01..C-10, A-09..A-20) e o README. Migrations já aplicadas **não são editadas**:
> tudo vai numa migration nova.
>
> **Status:** plano proposto; as perguntas da seção 9 precisam de resposta do usuário antes da execução.

## 0. Decisões do usuário (2026-12-07) — valem sobre o resto do documento

1. **Sobreposição bloqueia.** (Mudou em 2027-01-01: cadastrar ou mudar a escala pessoal só avisa; ver P-09 em
   `docs/regras.md`.) Ninguém está em dois plantões ao mesmo tempo: troca/extra de grupo que bata com plantão
   pessoal é recusada (como já é entre grupos). "Se a pessoa entrar num grupo, a escala dela vai ser a que definir no
   grupo; se estiver sozinha, a escala solo dela."
2. **Várias escalas pessoais, com nome.** "A pessoa pode ter 2 empregos e ter 2, 3 escalas… cadastra o que quiser, mesmo
   comportamento de grupo, só que sem controle de pessoas na escala do dia." Consequências no plano:
   - sem `groups_one_personal_idx`; cada escala pessoal é um grupo `kind = 'personal'` próprio, com nome, cor, turnos;
   - RPCs: `create_personal_schedule(p_name, p_color, p_pattern)` (cria o grupo pessoal + regra),
     `set_personal_schedule(p_group, p_pattern)` (muda a regra), `end_personal_schedule(p_group)`; ajustes de
     nome/cor/turnos pelo `update` por coluna que já existe para gerente;
   - Minha escala lista **N cartões** de escala pessoal ("Escala pessoal · só você vê") + botão "Nova escala pessoal";
     o assistente com `?personal=<groupId>` (mudar) ou `?personal=new` (nova, pede nome);
   - legenda/filtro do calendário e Meu mês mostram cada escala pessoal pelo nome;
   - sem lotação, sem escala do dia com colegas, sem trocas/extras/ofertas/convite, sem pedidos de entrada.
3. **Folga e falta entram agora**, sem aprovação (a pessoa é a única "gerente"): no plantão pessoal, "Folga" (vira
   `day_off`) e "Falta"/"Atestado" (registro próprio, como V-06 mas só o dono existe). Liberar no guarda do banco
   `shift_absences` e um caminho de folga direta (sem `leave_requests` pendente: RPC `set_personal_day_off(p_shift,
p_on boolean)` ou `request_leave` aprovado na hora para grupo pessoal — escolher o mais simples e testar). Contam
   no Meu mês como nos grupos.
4. **Ao ser aprovado num grupo:** oferecer "Encerrar escala pessoal" com um toque (aviso `PersonalOverlapNotice`); nada
   automático. Com várias escalas pessoais, o aviso diz qual (pelo nome) se sobrepõe.
5. Landing (pergunta 5): ainda não decidido — não mudar a landing nesta entrega.
6. **Trocas na escala pessoal são registradas pela própria pessoa** (não há colega no app para aceitar): "ela pode
   marcar lá: troca com fulano; ela só escreve o nome da pessoa, pode marcar uma cor e um ícone pra ela". Ou seja:
   - **Contatos pessoais** do dono (tabela nova só do dono, RLS `user_id = auth.uid()`): nome livre (≤ 60), cor (da
     paleta de tokens, como `Group.color`) e ícone (conjunto fechado de ícones lucide, ex.: user, heart, star,
     stethoscope…). Reaproveitáveis em outras trocas; editar/apagar em Minha escala ou no próprio fluxo.
   - **Registrar troca** num plantão pessoal: escolhe/cria o contato → o plantão sai da agenda dela como "trocado com
     Fulano" (mesmo visual do plantão passado adiante, C-10, com a cor/ícone do contato) e, se houver contrapartida,
     ela informa o plantão que recebe em troca (dia/turno) — que entra como plantão da escala pessoal "trocado com
     Fulano". Desfazer a troca volta ao original. Sem pedido, sem aceite, sem antecedência mínima (T-05 não vale).
   - Implementação sugerida: reaproveitar `shift_overrides` (status `swapped`, dono = ela ou "fora") + uma referência ao
     contato, e o plantão recebido como plantão avulso do grupo pessoal (como os extras materializados, id próprio);
     o executor escolhe o mais simples e documenta. Contatos e trocas pessoais só o dono vê (V-08); nada vai para
     notificação de terceiros.
   - Ainda vale a regra 1: o plantão recebido conta na sobreposição com grupos.

## 1. Situação atual (conferida no código)

- `schedule_patterns.group_id uuid not null` + FK `(group_id, user_id) → group_members`; índice
  `schedule_patterns_one_active_idx (group_id, user_id) where active` (`20261205000000_schedules.sql`). Escrita só por
  `request_pattern` / `apply_pattern` / `decide_pattern_request` / `decide_join_request` / `set_my_on_duty`.
  `request_pattern` **aplica direto quando a pessoa é gerente que faz plantão** (G-05).
- `groups`: `invite_code text not null unique` (formato `XXX-0000`), `timezone`, `day_start`, `night_start`, `min_*`;
  `grant select` na tabela inteira; `grant update (name, color, day_start, night_start, min_staff_day, min_staff_night,
min_rest_hours, min_change_notice_hours)` para gerente (policy "groups: gerente edita"). RLS de leitura:
  `is_group_member(id)` ou pedido de entrada próprio.
- Geração no SQL: `pattern_starts` (fuso de `groups`), `generated_shift` (lê `groups` para fuso e turno),
  `user_shifts_between` (redefinida nas migrations de faltas e de extras; faz `join groups`), `has_shift_overlap`,
  `notif_user_shifts` e `reminder_candidates`/`generate_shift_reminders` (`20261209010000`; percorre `schedule_patterns`,
  corpo do lembrete usa `notif_group_name(group_id)`). Todas fazem **join em `groups`**.
- Cliente: `generateShifts(pattern, group, from, to)` (`src/lib/schedule/generate.ts`) usa `group.dayStart/nightStart`
  para o turno (P-01); `Shift.groupId: string` obrigatório; a cor do chip vem do grupo (C-01). Mesclagem:
  `src/lib/groups/api.ts` (`fetchSnapshot`), `merge.ts` (`toGroup`), `mergeSchedules.ts`, `rows.ts` (`GroupRow`).
- O papel no grupo ativo define a visão (`effectiveViewAs`, `store.tsx`, `roleIn(state, activeGroupId, …)`); o grupo ativo
  vem de `effectiveActiveGroupId` (`src/lib/mock/persist.ts`) sobre `groupsForUser`.
- Onboarding (`src/components/views/onboarding/`): `useOnboarding.ts` (`GroupForm.mode: 'join' | 'create'`),
  `StepGroupSetup.tsx`, `OnboardingView.tsx` (leva a `/escala/nova?from=onboarding…`), assistente `useScheduleWizard.ts`
  (+ `wizardMode.ts`, `wizardCollisions.ts`, `computePreview.ts`), "Minha escala" = `MyScheduleView.tsx` sobre
  `scheduleOverview` (`src/lib/mock/scheduleSelectors.ts`).
- Navegação: `src/components/shell/nav.ts` (`MEMBER_NAV`: Calendário · Grupo · Pedidos · Meu mês · Mais),
  `useShellState.ts`; telas de gerente protegidas por `common/ManagerGate.tsx`.

## 2. Modelo de dados — opções

### (a) "Grupo pessoal" oculto (RECOMENDADA)

Um grupo de uma pessoa só, marcado `groups.kind = 'personal'`, **sem código de convite**, criado pelo servidor. A pessoa é
`manager` com `on_duty = true` (assim `request_pattern` aplica direto, sem pedido).

Prós:

- **Reaproveita tudo:** ids `sh_<regra>_<yyyyMMddHH>`, `generated_shift`, `user_shifts_between` (sobreposição P-05),
  `notif_user_shifts`, lembretes N-01/N-02 e push, `monthlyStats` ("Meu mês"), calendário pessoal, `generateShifts`,
  `mergeSchedules`, assistente de escala e `request_pattern`. **Nenhuma função de geração muda.**
- **Turnos e fuso sem grupo:** ficam na linha do grupo pessoal (`day_start/night_start` padrão 07:00/19:00, `timezone` =
  `profiles.timezone`), editáveis pelo dono com o `update` por coluna que já existe.
- **Privacidade de graça:** `is_group_member` = só o dono. `group_people()`, `schedule_patterns`, `group_members`, `groups`
  e `shift_overrides` não vazam. Nenhum gerente vê nada.
- **Lembrete:** o corpo usa o nome do grupo pessoal ("Minha escala" ou o nome que a pessoa der).

Contras / cuidados:

- O grupo pessoal **não pode aparecer** em telas e ações de grupo: seletor do topo, escala do grupo, gerente, trocas,
  extras, ofertas, convite. O ponto mais perigoso: como a pessoa é "gerente" dele, se ele virar o grupo ativo a navegação
  vira a de gerente. Mitigação: seletor único `teamGroupsForUser` e um guarda no banco.
- `invite_code` precisa aceitar `null` só para o pessoal.
- Se a pessoa entrar num grupo com a mesma escala, os plantões ficam duplicados (seção 4).

### (b) `group_id` nulo = regra pessoal do dono

Prós: modelo "puro", sem grupo fictício.

Contras:

- Remove a FK e cria índice próprio; muda a RLS (`group_id is null and user_id = auth.uid()`).
- **Redefinir** `pattern_starts`, `generated_shift`, `user_shifts_between` (terceira redefinição), `notif_user_shifts`,
  `reminder_candidates`, com `left join groups`, fuso e turno vindos de `profiles` (colunas novas
  `profiles.day_start/night_start`) e `notif_group_name(null)`.
- `request_pattern` e `apply_pattern` não servem (exigem membro).
- No cliente `Shift.groupId` é obrigatório e a cor vem do grupo: acabaríamos criando um **grupo virtual** no cliente do
  mesmo jeito.
- Muito mais SQL reescrito e risco de divergir do porte de `generateShifts`.

### (c) Tabela separada `personal_patterns` (só dono)

Prós: isolamento total.

Contras:

- Duplica a validação e todos os helpers SQL (`union` em `user_shifts_between`, `notif_user_shifts`, `generated_shift`).
- Novo prefixo de id; nova mesclagem no cliente; mesmo problema de grupo virtual.
- Custo maior que (b).

**Decisão recomendada: (a).** É a de menor superfície, a mais coerente com A-11/A-14/A-17 e a que tem a privacidade
garantida pelo RLS já testado. O preço é disciplina para filtrar o grupo pessoal no cliente, mais guardas no banco por
**trigger** (mesma decisão da A-17: "triggers, não RPCs recriadas").

## 3. Comportamento

| Recurso                                                                                     | Escala individual                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Plantões no calendário pessoal (`MyCalendar`), próximo plantão, chip com cor própria (C-01) | Sim                                                                                                                                                                                |
| Lembretes N-01/N-02 e push (servidor)                                                       | Sim, sem mudança (`reminder_candidates` já pega)                                                                                                                                   |
| "Meu mês" (`monthlyStats`) e filtro por grupo                                               | Sim; filtro mostra "Escala pessoal"                                                                                                                                                |
| Conflito com compromisso pessoal/Google (V-04)                                              | Sim, só aviso (já existe)                                                                                                                                                          |
| Sobreposição com plantões de grupos (P-05)                                                  | **Bloqueia** no banco (aceitar troca/extra num grupo que se sobreponha à escala pessoal) e no cadastro (`computePreview`): "bate com sua escala pessoal em N dias". Ver pergunta 1 |
| Emenda (D-01..D-05)                                                                         | Avisa, como entre grupos                                                                                                                                                           |
| Trocas, desfazer, devolver, extras, ofertas, lotação, escala do grupo, relatório do gerente | **Não** (recusado no banco)                                                                                                                                                        |
| Folga/falta/atestado na escala pessoal                                                      | **Não no MVP** (recusado no banco; ver pergunta 3)                                                                                                                                 |
| Turno diurno/noturno e fuso                                                                 | Linha do grupo pessoal: padrão 07:00/19:00 e o fuso do perfil; o dono edita em Minha escala                                                                                        |
| Mudar a escala                                                                              | Direto, sem aprovação (desativa a anterior, P-02)                                                                                                                                  |
| Encerrar                                                                                    | `end_personal_schedule`: os plantões passados ficam (histórico e Meu mês), os futuros somem                                                                                        |

## 4. Quando a pessoa entra num grupo (ou cria um) com a mesma escala

- Até a aprovação do gerente (G-04) a escala pessoal continua valendo: a pessoa não fica descoberta.
- **Assistente** (`useScheduleWizard`): entrando, criando ou cadastrando num grupo, com escala pessoal ativa, o primeiro
  passo oferece "Usar minha escala pessoal" (preenche tipo, horário, âncora e duração a partir do `SchedulePattern`
  pessoal). Na revisão: "Sua escala pessoal continua até o gerente aprovar. Depois você pode encerrá-la."
- **Depois da aprovação** (ou criação), a função pura `personalOverlaps(state, userId, now)` em
  `src/lib/schedule/personalOverlap.ts` lista os plantões futuros (60 dias) da escala pessoal que se sobrepõem a plantões
  de grupos. Se houver, aparece o aviso `PersonalOverlapNotice` no calendário e em Minha escala: "Sua escala pessoal
  tem 12 plantões nos mesmos horários do grupo UTI. Encerrar a escala pessoal?" Botões: "Encerrar escala pessoal"
  (chama `end_personal_schedule`) e "Manter".
- Enquanto não encerra, a sobreposição bloqueia trocas e extras do grupo nesses horários (`has_shift_overlap`). O texto
  de erro já é genérico e não revela o motivo (V-07).
- **Racional:** sobreposição real entre a pessoal e a de grupo quase sempre é a mesma escala, porque ninguém está em dois
  lugares. Mesmo assim, a decisão fica com o usuário: nada é encerrado automaticamente (ver pergunta 4).
- Não migramos a regra pessoal para dentro do grupo: a de grupo precisa de aprovação do gerente e de outro fuso/turno.

## 5. Privacidade

- Leitura: só o dono (RLS existente via `is_group_member`). Gerente de qualquer grupo não vê a escala, os plantões nem o
  nome do grupo pessoal. `group_people()` e `find_group_by_invite` não o expõem (sem código).
- O gerente pode perceber que alguém "não pôde aceitar" uma troca ou extra por sobreposição. Isso já acontece com outro
  grupo; o banco não diz o motivo (V-07, D-04).
- Textos legais (V-03; o usuário autorizou ajustar sem pedir): Política, em "Dados de escala", acrescentar
  "Escala pessoal: se você cadastra uma escala sem grupo, só você a vê; ela não é compartilhada com nenhum gerente ou
  colega." Em "Com as pessoas dos seus grupos", deixar claro que a escala pessoal não entra. Termos, seção
  `grupos`: o app também pode ser usado sem grupo.

## 6. UX (mobile-first 375px, C-04, L-01..L-04)

- **Onboarding, passo 2** (`StepGroupSetup`): título "Como você quer usar o app?" com três `OptionCard` (C-05):
  "Entrar num grupo" (código), "Criar um grupo", **"Só minha escala"** ("Cadastre seus plantões sem grupo. Só você vê.
  Dá para entrar num grupo depois."). `GroupForm.mode` ganha `'personal'`. `groupReady` = true. Pula a criação de grupo.
  Permissões mostram o Google Agenda. `StepReady` com "Cadastrar minha escala" →
  `/escala/nova?from=onboarding&personal=1`.
- **Assistente** com `personal=1`:
  - sem seletor de grupo;
  - grupo de prévia = o grupo pessoal se existir, senão um rascunho local `{ id: 'personal-draft', personal: true,
dayStart: '07:00', nightStart: '19:00', timezone: perfil }` só para `computePreview`;
  - `wizardMode`: título "Cadastrar minha escala" / "Mudar minha escala", botão "Salvar escala";
  - salvar chama `savePersonalSchedule`;
  - toast "Escala 12x36 salva. Seus plantões já aparecem no calendário."
- **Minha escala** (`/escala`, `MyScheduleView`):
  - primeiro cartão "Escala pessoal · só você vê" com a escala atual ("12x36 · 07h–19h") ou "Sem escala pessoal" e as
    ações "Cadastrar" / "Mudar" / "Encerrar";
  - "Encerrar" com confirmação concreta (L-04): "Seus plantões pessoais a partir de agora saem do calendário. Os
    passados continuam no Meu mês." Botão "Encerrar escala pessoal";
  - edição de nome, cor e início dos turnos diurno/noturno numa linha "Ajustes";
  - para quem não tem grupo, o cartão "Trabalha em equipe? Entre num grupo ou crie o seu" leva ao onboarding de grupo.
- **Calendário:**
  - chip com a cor do grupo pessoal e o ícone de turno (C-01);
  - legenda e filtro mostram "Escala pessoal";
  - `MissingPatternNotice` ignora o grupo pessoal;
  - no `ShiftDetail` de plantão pessoal, sem ações de troca, falta, folga ou colegas (`ShiftMates`); só o resumo.
- **Navegação sem grupo:**
  - mantém `MEMBER_NAV`;
  - "Grupo" (`/grupo`) mostra `EmptyState` "Você ainda não está em um grupo" com "Entrar com código" e "Criar grupo";
  - "Pedidos" fica vazio (mostra a entrada pendente, se houver);
  - telas de gerente seguem o `ManagerGate` ("Entre em um grupo ou crie o seu…");
  - o grupo pessoal **nunca** é grupo ativo, então a visão nunca vira gerente por causa dele.

## 7. Fases de implementação

Cada fase termina com `npm run check` verde e um commit. As regras são revisadas no mesmo commit (CLAUDE.md).

### F1 — Banco (`supabase/migrations/20261214000000_personal_schedule.sql`) + pgTAP

1. `alter table public.groups add column kind text not null default 'team' check (kind in ('team','personal'));`
   `kind` **fora** do `grant update`, então não muda pelo app.
2. `alter table public.groups alter column invite_code drop not null;` mais a constraint
   `groups_invite_code_kind check ((kind = 'team') = (invite_code is not null))`. A checagem de formato existente
   aceita `null`. `find_group_by_invite` e `request_join` passam a não achar o grupo pessoal sem mudar uma linha.
3. `create unique index groups_one_personal_idx on public.groups (created_by) where kind = 'personal';`
   Uma por pessoa; ver pergunta 2.
4. Trigger genérico `public.guard_team_group()` (`security definer`, `search_path ''`):
   - `before insert` em `swap_requests`, `extra_shifts`, `extra_offers`, `leave_requests`, `shift_absences`,
     `group_join_requests`: se `new.group_id` é pessoal, `raise exception 'A escala pessoal não tem trocas, extras nem
folgas.' using errcode = 'P0001'`;
   - `before insert or update` em `group_members`: num grupo pessoal só pode existir o criador, com `role = 'manager'`
     e `on_duty = true`. Isso bloqueia `set_my_on_duty(false)`, `set_member_role` e qualquer membro novo; a transação
     inteira é desfeita.
   - Sem `execute` para `anon`/`authenticated`.
5. RPC `public.set_personal_schedule(p_pattern jsonb, p_name text default null, p_color text default null) returns
jsonb` (`security definer`, `search_path ''`):
   - exige `auth.uid()`;
   - `perform public.pattern_fields(p_pattern)`;
   - acha ou cria o grupo pessoal: `insert … (kind 'personal', invite_code null, name coalesce(btrim(p_name), 'Minha
escala'), color coalesce(p_color, 'sky'), timezone do perfil, min_staff_day/night 0, created_by uid) on conflict do
nothing`, depois `select`;
   - garante o vínculo em `group_members` (`manager`, `on_duty true`);
   - `public.apply_pattern(v_group, v_uid, p_pattern, v_uid)`;
   - devolve `{groupId, patternId}`;
   - `grant execute … to authenticated`, `revoke … from public, anon`.
6. RPC `public.end_personal_schedule() returns boolean`: `update schedule_patterns set active = false, ended_at = now()`
   na regra ativa do grupo pessoal do `auth.uid()`. Devolve se havia regra.
7. Comentários explicando P-09 / V-08.
8. pgTAP `supabase/tests/database/personal_schedule.test.sql`:
   - criar e mudar a escala (a anterior fica inativa com `ended_at`); segunda chamada reaproveita o grupo;
   - outro usuário, inclusive gerente de um grupo em comum com o dono, não lê `groups`, `group_members` nem
     `schedule_patterns` do grupo pessoal;
   - `group_people` não traz nada a mais;
   - `find_group_by_invite` não acha (`invite_code` nulo);
   - `request_swap`, `create_extra`, `create_extra_offer`, `request_leave`, `set_shift_absence`, `set_my_on_duty(false)`
     e `set_member_role` falham no grupo pessoal com mensagem em pt-BR;
   - `generated_shift('sh_<regra>_<yyyyMMddHH>')` resolve;
   - `has_shift_overlap` enxerga a escala pessoal (bloqueia o aceite de troca que se sobrepõe num grupo);
   - `reminder_candidates` gera o lembrete do plantão pessoal com o nome do grupo pessoal no corpo;
   - `end_personal_schedule` encerra.
   - Rodar também `groups_rls`, `schedules_rls`, `swaps_rls`, `extras_rls`, `absences_leaves_rls` e
     `notifications_events` (regressão).

Aceite: todos os testes pgTAP passam; nenhuma migration antiga foi alterada; nenhuma função de geração redefinida.

### F2 — Camada de dados do cliente (`src/lib`) + Vitest

- `src/lib/groups/rows.ts`: `GroupRow.kind: 'team' | 'personal'` e `invite_code: string | null`.
- `merge.ts`/`toGroup`: `personal: r.kind === 'personal'`, `inviteCode: r.invite_code ?? undefined`.
- `src/lib/types.ts`: `Group.personal?: boolean` (JSDoc: "Escala pessoal (P-09): só o dono vê; fora de toda tela de
  grupo").
- `src/lib/mock/selectors.ts`:
  - `teamGroupsForUser` (= `groupsForUser` sem `personal`);
  - `personalGroupFor(state, userId)`;
  - `isPersonalGroupId(state, id)`;
  - `dutyGroupsForUser` passa a usar os grupos de equipe.
  - Decidir caso a caso quem continua com `groupsForUser` (calendário pessoal, Meu mês, legenda, Minha escala).
- `src/lib/mock/persist.ts`: `effectiveActiveGroupId` usa `teamGroupsForUser` (o grupo pessoal nunca é ativo, então
  `viewAs` nunca vira gerente por ele).
- `src/lib/groups/api.ts`: `setPersonalScheduleRemote(pattern, opts?)`, `endPersonalScheduleRemote()`.
- Ações do store em `src/lib/mock/remoteActions.ts` + `storeTypes.ts`: `savePersonalSchedule(draft)` e
  `endPersonalSchedule()` (chamam a RPC e depois `refreshRemote`).
- `src/lib/groups/migrateLocal.ts`: ignora o grupo pessoal.
- `scheduleOverview`: linha do grupo pessoal primeiro, com `personal: true`.
- Nova função pura `src/lib/schedule/personalOverlap.ts` (`personalOverlaps`) + testes.
- Vitest: `merge.test.ts` (grupo pessoal mesclado e plantões gerados); `selectors.test.ts` / `scheduleSelectors.test.ts`;
  persist (grupo ativo nunca pessoal); `remoteActions.test.ts`; `personalOverlap.test.ts`. Fuso de São Paulo (A-06);
  cobertura de `src/lib` ≥ thresholds.

Aceite: com um snapshot que só tem o grupo pessoal, `viewAs = 'member'`, `activeGroupId = ''`, e `shiftsForUser` traz os
plantões pessoais.

### F3 — Auditoria das telas de grupo (UI)

Trocar para `teamGroupsForUser` ou esconder o pessoal em:

- `shell/useShellState.ts` (seletor do topo) e `Header.tsx`;
- `calendar/GroupCalendar.tsx`;
- `common/ManagerGate.tsx`;
- `requests/useExtraOfferComposer.ts`;
- `swaps/useSwapComposer.ts` (plantões pessoais fora da lista de negociáveis);
- `calendar/ShiftDetail.tsx`, `TransferActions.tsx`, `AbsenceDialog.tsx` e `ShiftMates.tsx` (sem ações em plantão
  pessoal);
- `calendar/MyCalendar.tsx` (`missingPattern` ignora o pessoal);
- `onboarding/useScheduleWizard.ts` (seletor de grupo sem o pessoal, salvo em `personal=1`);
- `onboarding/wizardCollisions.ts` / `computePreview.ts` (o texto "na sua escala pessoal" em vez de "no grupo Minha
  escala").

Manter (com rótulo "Escala pessoal") em `Legend.tsx`, no filtro do `MyCalendar`, em `stats/MyMonthView.tsx` e em
`DayPanel.tsx` (`hasGroup` passa a considerar só os grupos de equipe para o CTA de entrar em grupo).

Aceite: com só o grupo pessoal, não aparece seletor de grupo, menu de gerente, botão de troca/extra/falta nem o grupo em
`/grupo`. Sem rolagem horizontal em 375px.

### F4 — Assistente e Minha escala

- `useScheduleWizard` com `?personal=1`: grupo de prévia pessoal ou rascunho; sem passo de grupo; salvar chama
  `savePersonalSchedule`.
- `wizardMode` aceita `personal` (+ `wizardMode.test.ts`).
- `savedToast` ganha o caso pessoal.
- `MyScheduleView`: cartão "Escala pessoal" (cadastrar, mudar, encerrar com `ConfirmDialog` no padrão do projeto) e
  "Ajustes" (nome, cor, turnos via `updateGroupRemote`, que já é permitido ao "gerente").
- Respeitar os limites de 250 linhas por arquivo e 120 por função: extrair `PersonalScheduleCard.tsx`.

Aceite: cadastrar, mudar e encerrar refletem no calendário após a sincronização; o lembrete aparece no sininho na próxima
hora (servidor).

### F5 — Onboarding

- `useOnboarding.ts`: `mode: 'join' | 'create' | 'personal'`, `isGroupReady` e `managerOnly` false.
- `StepGroupSetup.tsx`: terceira `OptionCard`.
- `OnboardingView.tsx`: `onCreateSchedule` → `/escala/nova?from=onboarding&personal=1`.
- `StepReady.tsx`: texto para o modo pessoal.
- Teste do modelo (helpers puros extraídos para `src/lib` ou para `onboarding/*.test.ts`).
- e2e (`e2e/`, 375×812): "Só minha escala" → cadastro 12x36 → plantões no calendário → `/grupo` vazio com CTAs.

### F6 — Entrar num grupo tendo escala pessoal

- Assistente: "Usar minha escala pessoal" preenche o rascunho (helper puro `draftFromPattern` testado).
- `PersonalOverlapNotice` no `MyCalendar` e no `MyScheduleView`, usando `personalOverlaps`; "Encerrar escala pessoal"
  chama `endPersonalSchedule`.
- e2e: pessoa com escala pessoal entra num grupo e é aprovada → aparece o aviso → encerra → os plantões pessoais futuros
  somem.

### F7 — Regras, README e textos legais

- `docs/regras.md`:
  - **nova P-09** "Escala pessoal": sem grupo; grupo pessoal oculto; o que vale e o que não vale; mudar direto;
    encerrar mantém os passados;
  - **nova V-08** "Escala pessoal só o dono vê": nem gerente; sobreposição bloqueia sem revelar o motivo;
  - **rever** P-04 (o calendário unifica grupos **e** a escala pessoal), P-05 (a escala pessoal conta na sobreposição),
    G-04/G-06 (Minha escala ganha o cartão pessoal; o onboarding tem a terceira opção), G-09 (não se aplica ao grupo
    pessoal), C-01 (cor do chip do pessoal), N-06 (lembretes incluem a escala pessoal), A-09 (o grupo pessoal vem do
    snapshot), A-11 (`kind`, `invite_code` nulo);
  - **nova A-22** (migration, triggers de guarda, RPCs, testes; A-21 já é "só dado real");
  - **rever** M-08 se a landing mudar (pergunta 5).
- README: RPCs novas, migration, funcionalidade "Escala sem grupo".
- `views/legal/privacySectionsA.tsx` e `termsSections.tsx` (V-03); atualizar a data em `legalInfo.ts`.

## 8. Riscos

- **Vazamento do grupo pessoal em telas de grupo**, inclusive a visão de gerente. Mitigação: seletor único,
  `effectiveActiveGroupId` só com grupos de equipe, F3 com lista fechada de arquivos e `grep groupsForUser` revisado na
  revisão.
- **Trigger em `group_members`** pode quebrar `set_my_on_duty` ou `set_member_role` de grupos de equipe se a condição
  estiver errada. Testar a regressão em `groups_on_duty.test.sql`.
- **Duplicação ao entrar num grupo** bloqueia trocas até encerrar. Mitigação: o aviso de F6 com um toque.
- **Cliente que supõe `inviteCode` sempre presente** (compartilhar convite, `GroupNav`): o grupo pessoal nunca chega
  nessas telas, mas tipar `string | undefined` já cobre.
- **Fuso:** os plantões pessoais usam o fuso do perfil gravado no grupo. Um aparelho em outro fuso gera ids diferentes,
  como nos grupos (A-14); sem ação.
- **Trabalho paralelo:** a remoção dos dados de mock (branch `remover-mock`) mexe em `src/lib/mock/` e telas. Partir da
  main já com ela mesclada; não reintroduzir dados de exemplo.

## 9. Perguntas em aberto (só as que mudam o plano)

1. A escala pessoal **bloqueia** aceitar troca ou extra que se sobreponha num grupo (recomendado, coerente com P-05) ou
   só **avisa**? Só avisar exige redefinir `user_shifts_between` para excluir os grupos pessoais (mais uma migration).
2. **Uma** escala pessoal por pessoa (recomendado no MVP) ou **várias** (ex.: dois empregos sem equipe no app, cada uma
   com nome)? Várias = sem `groups_one_personal_idx`, a RPC recebe `p_group` e Minha escala lista N cartões.
3. Marcar **folga/falta** num plantão pessoal (ex.: férias, "não fui") entra agora ou depois? Agora = liberar
   `shift_absences` e uma RPC simples de folga direta no grupo pessoal, e o Meu mês passa a contá-las.
4. Ao ser aprovado num grupo com a mesma escala: **oferecer encerrar** a pessoal com um toque (recomendado) ou
   **encerrar automaticamente** na aprovação (exige guardar a opção no pedido de entrada e redefinir
   `decide_join_request`)?
5. A landing (M-08) passa a dizer "use sozinho ou com a sua equipe"?
