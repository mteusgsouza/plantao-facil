# Meu Plantão

PWA de escalas de plantão (pt-BR). **Versão 0.9.1**: Fases 1 a 9 do plano concluídas e em produção, mais a escala sem grupo (P-09) (https://meu-plantao.mateusgsouza.com.br); falta a Fase 10 (polimento e verificação OAuth do Google). Tudo roda no Supabase (login Google ou e-mail e senha, banco com RLS, Edge Functions, pg_cron); `src/lib/mock/` é o store local da UI (snapshot do Supabase mesclado), sem nenhum dado de exemplo (A-21). Next 16 (App Router, `cacheComponents` ligado), React 19, Tailwind v4, shadcn/ui (estilo **base-nova**, baseado em `@base-ui/react`: use a prop `render` em vez de `asChild`; `cn` vem do pacote `cn`, reexportado em `@/lib/utils`).

**Versão:** fica em `package.json` (`version`). Convenção: `0.<fase concluída>.<entrega>` (o último número sobe a cada correção ou funcionalidade entregue fora das fases); a `1.0.0` sai com a Fase 10.

```
npm run dev     # http://localhost:3000  (sem sessão vai para /login)
npm run build
npm test        # vitest
```

"Hoje" = o relógio real (`src/lib/clock.ts`; `now` do store, que se atualiza a cada minuto e ao voltar o foco). O `seed.ts` é **só fixture dos testes Vitest** (nunca chega à UI; A-21), com datas fixas em torno de **2026-12-01 09:00** (`SEED_NOW`), que também é o relógio fixo dos testes. No estado local o usuário logado é sempre `u1` (`CURRENT_USER_ID`, em `mock/emptyState.ts`; o uuid do Auth é mapeado para ele), com nome e foto do perfil real. Não há seletor "Ver como": a visão segue o papel no grupo ativo (`effectiveViewAs`). Nos fixtures de teste, `u1` é Mateus Lima, membro em UTI Adulto `g1` e Pronto-Socorro `g2`.

## O que o app faz

**Previsto no plano:**

- **Login com Google ou com e-mail e senha** (Supabase Auth; confirmação e nova senha por código no e-mail), perfil com fuso e horário de silêncio; onboarding guiado.
- **Grupos:** criar, entrar por código ou **link de convite** (qualquer membro convida em Grupo › Convidar; o link `/onboarding?code=` sobrevive ao login e pula a escolha de grupo; o gerente aprova), papéis membro/gerente.
- **Escalas:** regra por pessoa (12x36, 24x72, dias da semana…) com pré-visualização em qualquer mês; plantões gerados a partir da regra; calendário pessoal (todos os grupos) por mês, **ano inteiro** ou lista, sem limite de meses para trás ou para a frente, e do grupo (dia, semana, lista, mês, com quem está em cada turno).
- **Agenda pessoal** (compromissos) e aviso de conflito com plantão.
- **Trocas** entre colegas com aceite transacional e "trocado com" no plantão.
- **Faltas e atestados** (o colega vê só "ausente", V-06) e **Meu mês** (plantões, horas, trocas, extras, faltas, atestados, folgas).
- **Gerente:** painel de lotação (ok/atenção/crítico), plantão extra convidando quem está livre, relatório com export CSV.
- **Notificações:** sininho no app, lembretes de plantão respeitando o silêncio e Web Push no navegador/PWA.
- **Google Agenda (só leitura):** importa a agenda principal como compromissos só leitura na Agenda pessoal; nada é escrito no Google (plantões vivem só no app, avisos vêm do app).

**A mais, além do plano original:**

- **Desfazer troca e pedir o plantão de volta**, com a cadeia de transferências (linha do tempo com fotos, visível só para quem está nela e o gerente, T-06) e antecedência mínima configurável pelo gerente.
- **Pedidos de folga** (gerente aprova vendo como fica a lotação) e **ofertas de extra** (o membro se oferece para um turno descoberto).
- **Pedidos de mudança de escala:** a entrada no grupo e cada mudança de regra passam pelo gerente; quem pediu vê o aviso "aguardando aprovação".
- **Gerente só de gestão:** o gerente pode não fazer plantão no grupo (`on_duty`).
- **Emenda (24h seguidas):** detectada e sinalizada no plantão e para o gerente, com aviso antes de aceitar extra ou troca que gere emenda.
- **Indicadores visuais:** plantão passado adiante fica apagado no calendário; ausência e folga aparecem com rótulo na escala do grupo; o botão de extra some quando o turno já começou.
- **Landing page pública** (`/`), **Política de Privacidade** e **Termos de Uso** (exigidos pela verificação OAuth do Google).
- **Tema claro/escuro.** Não há dados de exemplo: só dado real (A-21); quem entra começa sem grupos e cria o seu ou entra por convite.
- **Escala sem grupo** (P-09, A-22): "Só minha escala" no onboarding (que não é escolha exclusiva) e "Adicionar escala" em Mais › Minhas escalas (escala pessoal, entrar num grupo com código ou criar um grupo); dá para ter várias escalas ao mesmo tempo, de grupos e pessoais (até 20), cada pessoal com nome, só o dono vê; folga e falta diretas, troca registrada no próprio calendário (com quem trocou é opcional); se a escala bater com outra, o app avisa e deixa salvar.
- **Agendamentos econômicos** (A-19): o cron do Google só fica ativo com alguém conectado, e os jobs só chamam Edge Function quando há trabalho.

## Estrutura

- `src/lib/types.ts` contrato de tipos (+ `MockState`, `StaffingLevel`).
- `src/lib/schedule/generate.ts` `generateShifts(pattern, group, from, to)`, `periodFor`, `shiftId`, `eachDay`. Ciclo a partir de `anchorStart` (nada antes da âncora); período pela hora de início vs `dayStart/nightStart`.
- `src/lib/schedule/doubles.ts` `findDoubles(shifts)` -> `{first, second, hours}[]` (emenda = plantões ativos do mesmo usuário emendados; 24h seguidas), `doubleFor`, `isDoubleDay`, `previewDouble(userShifts, candidato)`. Selo "24h" em `components/shift/DoubleInfo`. Seed: emenda aceita em 05/12 (extra `x2`) e convite pendente `x3` (07/12) que gera emenda.
- `src/lib/schedule/availability.ts` `isAvailable({ userId, startsAt, endsAt }, state, { minRestHours?, ignoreShiftIds? }?)` -> `{ok, reason?: 'overlap'|'absence'|'personal', warnings?: ('rest'|'double')[]}`. Considera plantões `scheduled/swapped` do usuário em qualquer grupo. `minRestHours` (padrão 0) só gera o aviso `rest`; `ignoreShiftIds` ignora plantões (ex.: o que seria cedido na troca).
- `src/lib/notifications/computeSendAt.ts` `computeShiftReminder(shift, prefs, userShifts, { tz?, now? }?)`, `computeEventSendAt(createdAt, prefs, userShifts, { urgent?, tz? }?)`, `zonedTime({ y, m, d }, minutesOfDay, tz?)`. Fonte de verdade do cálculo; o servidor tem o porte em SQL (`notif_event_send_at`, `notif_reminder_at`), com o mesmo conjunto de casos em pgTAP. `push.ts` (`pushSupport`, `urlBase64ToUint8Array`, `serializeSubscription`, tipo `PushPayload`) são as regras puras do Web Push no navegador.
- `src/lib/format.ts` formatadores pt-BR: `formatDayShort` ("seg, 02/12"), `formatHour` ("07h"), `formatRange` ("07h–19h"), `formatMonth` ("dezembro 2026"), `formatDayLong`, `formatShiftWhen`, `formatRelative`, `firstName`, `initials`...
- `src/lib/ui/colors.ts` `TONES[tone]` (`soft`, `solid`, `text`, `bg`, `border`, `dot`), `PERIOD_TONE`, `LEVEL_TONE`, `STATUS_TONE`, rótulos. Tons: `day night swapped absent medical extra personal ok warn critical`. Em `globals.css` cada tom tem vars `--tone-X`, `-soft`, `-fg`, `-border` (claro/escuro via `prefers-color-scheme`), cores Tailwind (`bg-day-soft text-day-fg border-day-border bg-day`) e utilitários `.tone-day`, `.tone-day-solid`...
- `src/lib/mock/emptyState.ts` `CURRENT_USER_ID`, `defaultPrefs`, `createEmptyState()` (estado inicial: só a pessoa logada, sem nome). `src/test/cleanStart.ts` `withoutUserData` (fixture de teste).
- `src/lib/mock/seed.ts` (**só testes**) `createSeedState()`, `SEED_NOW`, `CURRENT_USER_ID` (escalas de exemplo geradas de nov/2026 a fev/2027). Seed: trocas `sw1`(aceita, passada) `sw2`(aceita, u1↔u6, 09–10/12) `sw3`(pendente recebida pelo u1, de u5) `sw4`(pendente enviada pelo u1 a u6) `sw5`(recusada); falta `ab1` (u5, 04/12 diurno) e atestado `ab2` (u6, 02/12, com `attachmentName`); extra `x1` (UTI, 04/12 diurno, 2 vagas, u3 já aceitou); 4 eventos pessoais do u1 (1 `google`); 10 notificações (algumas com `sendAt` futuro: filtre por `sendAt <= now`). Dezembro na UTI tem dias ok, warn e critical. Grupos do seed e códigos de convite (G-08): `g1` UTI Adulto `UTI-4821`, `g2` Pronto-Socorro `PS-3170`, `g3` Maternidade Odete Valadares (MOV) `MOV-2026` (gerente u14 Renata Quintela; u15–u19; só escalas, sem trocas/extras de exemplo; sem o `u1`). `src/lib/invite.ts` `findGroupByInvite`/`generateInviteCode`.
- `src/lib/mock/actions/` transições puras `(state, ...) => state` (testáveis sem React), por assunto e reexportadas em `actions/index.ts`: `patterns` (createPattern), `swaps`, `absences`, `events` (eventos pessoais), `extras`, `settings` (notificações lidas, prefs, grupo, papel), `base` (`nowDate`, `newId`, `notif({ userId, type, title, body, link? })`).
- `src/lib/mock/persist.ts` lógica pura do store: `parsePersisted`, `initialPersisted`, `acceptSwapResult`, `respondExtraResult` (o provider em `store.tsx` fica só com a cola React e fora da cobertura).
- `src/lib/ui/theme.ts` `THEME_COLORS` e `MANIFEST_BACKGROUND`: únicas cores literais (themeColor/manifest). O resto usa tokens (`--on-solid` = texto sobre fundo sólido de tom, classe `text-on-solid`).
- `src/lib/mock/store.tsx` `MockStoreProvider` (já no `app/layout.tsx`) + `useMockStore()`; persiste em `localStorage` (`escala-mock-v12`); o estado inicial é **limpo** (`createEmptyState`: só a pessoa logada, sem grupos/plantões), SSR renderiza esse mesmo estado e troca para o salvo ao hidratar (`hydrated`).
- `src/lib/mock/selectors.ts` seletores puros (recebem `state`).
- `src/components/` `calendar/MonthGrid`, `calendar/MiniMonth` (mês pequeno da visão Ano), `calendar/AgendaList`, `shift/ShiftChip`, `shift/ShiftCard`, `common/{UserAvatar,StatusBadge,PageHeader,EmptyState,StatTile,Placeholder}`, `shell/{AppShell,nav}`, `ui/*` (shadcn).

## Store: `useMockStore()`

Estado: `state` (`users groups members patterns shifts swaps absences personalEvents extras notifications prefs`), `now`, `hydrated`, `currentUserId`, `viewAs` (segue o papel no grupo ativo), `activeGroupId`/`setActiveGroupId`. Ações:

`createPattern({groupId, anchorStart, dutyHours, cycleHours, label}) -> id` (gera plantões; desativa padrão anterior do mesmo grupo e remove seus plantões futuros) ·
`requestSwap({requesterShiftId, targetId, offeredShiftIds, message}) -> Promise<{id, error?}>` (mensagem obrigatória; em grupo real vai ao banco) ·
`acceptSwap(swapId, acceptedShiftId?) -> Promise<ActionResult>` (inverte `assignedUserId` dos dois plantões, `status: 'swapped'`, mantém `originalUserId`; sem `acceptedShiftId` usa a 1ª oferecida; em grupo real é a transação `accept_swap`) · `rejectSwap` · `cancelSwap` (também assíncronas, `Promise<ActionResult>`) ·
`markAbsence({shiftId, type, note?, attachmentName?}) -> Promise<{id, error?}>` (status do plantão vira `absent`/`medical_leave`; em grupo real vai ao banco, sem anexo; falta só depois do início) · `clearAbsence(shiftId) -> Promise<ActionResult>` (remove falta/atestado) · `requestLeave` / `cancelLeave` / `decideLeave` (assíncronas; em grupo real vão ao banco, `decide_leave` é transacional) ·
`addPersonalEvent({title, startsAt, endsAt, allDay?, source?}) -> id` · `removePersonalEvent(id)` ·
`createExtra({groupId, startsAt, endsAt, period, slots, note?, inviteUserIds?}) -> id` (sem `inviteUserIds` convida todos os livres) ·
`respondExtra(extraId, userId, 'accepted'|'declined'|'pending')` (aceitar cria Shift `kind:'extra'` com id `extra_<extraId>_<userId>` se houver vaga; em grupo real o id é `rx_<extra>_<pessoa>` e a resposta é do próprio usuário) · `cancelExtra(extraId)` (só grupo real) · todas as ações de extra e de oferta de extra são assíncronas (`Promise<{ id, error? }>` / `Promise<ActionResult>`) ·
`markNotificationRead(id)` · `markAllNotificationsRead()` · `updatePrefs(patch)` · `updateGroup(groupId, patch)` · `setMemberRole(groupId, userId, role)` · `createGroup({name, dayStart, nightStart, minStaffDay, minStaffNight})` (cria o grupo com a pessoa como gerente e o torna ativo; action pura em `mock/actions/groups.ts`) ·
Escala pessoal (P-09; `mock/remotePersonalActions.ts`, todas assíncronas, vão ao banco e depois sincronizam): `createPersonalSchedule` · `savePersonalSchedule` · `endPersonalSchedule` · `deletePersonalSchedule` · `setPersonalDayOff` · `registerPersonalSwap` · `undoPersonalSwap` · `saveContact` · `deleteContact`.

## Seletores (`@/lib/mock/selectors`)

`shiftsForUser(state, userId, { from, to, groupId? })` · `shiftsForGroupDay(state, groupId, date)` (turnos que _começam_ no dia) · `staffingForDay(state, groupId, date) -> {day:{count,min,level}, night:{...}}` (ok: >= min; warn: min-1; critical: <= min-2; só `scheduled/swapped`) · `freeMembersFor(state, groupId, startsAt, endsAt) -> {user, role, available}[]` (sem motivo) · `monthlyStats(state, { userId, groupId?, month, now? }) -> {scheduled, done, hours, doneHours, swapsGiven, swapsReceived, extras, absences, medicalCertificates}` · `swapCandidates(state, requesterShiftId, targetUserId, now?)` · `userById` `groupById` `shiftById` `swapById` `groupsForUser` (inclui as escalas pessoais) `teamGroupsForUser` (só grupos de equipe: use em toda tela de grupo) `personalGroupsForUser` `isPersonalGroupId` `membersOfGroup` `roleIn` `personalEventsForUser` `pendingSwapsForUser` `unreadNotifications` `staffingLevel`.

## Componentes

- `MonthGrid {month?, defaultMonth?, onMonthChange?, selected?, onSelectDay?, renderDay?(date), getDayMarks?(date) -> {key,color,label}[] (barra de 3px no rodapé, um segmento por atividade), today?, cellClassName?}`
- `AgendaList<T> {items, getDate, getKey, renderItem, empty?}`
- `ShiftChip {shift | period/status/kind, label?: 'letter'|'time'|'icon'|'cell', colorBy?: 'period'|'group', groupColor?}` (cor = grupo, ícone sol/lua = turno, no calendário pessoal; `Group.color` + tokens `--grp-<c>[-soft|-fg]`, `groupColorVars` em colors.ts) · `givenAway?` (chip apagado de plantão passado adiante, C-10) · `GivenAwayCard {given}` · `ShiftCard {shift, showGroup?, showCoworkers?, href?, footer?}` (não coloque botões em `footer` junto com `href`)
- `UserAvatar {user, size?}` · `StatusBadge {tone}` / `ShiftStatusBadge` / `SwapStatusBadge` / `LevelBadge` · `PageHeader {title, subtitle?, action?, back?: string|boolean}` · `EmptyState {icon?, title, description?, action?}` · `StatTile {label, value, hint?, tone?, icon?}`

### Componentes compartilhados (promovidos de `views/`)

| Componente                                                                                                                               | Para que serve                                                                                                                                                                    | Onde é usado                                                                                                                                                     |
| ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `common/OptionCard {selected, onSelect}`                                                                                                 | Cartão de escolha única (`role="radio"`, `data-selected`)                                                                                                                         | Onboarding (escala, turno, turma, grupo, modo do grupo)                                                                                                          |
| `common/SelectableRow {mode?: 'checkbox' \| 'radio', checked, onCheckedChange, disabled?, media?, title, subtitle?, meta?, classNames?}` | Linha inteira clicável (≥44px) com indicador estilizado (`role=checkbox/radio`, `data-state`, teclado Espaço/Enter); substitui `<input type=checkbox>` nativo (proibido por lint) | Gerente › Extra (de folga, emenda), Trocas (datas oferecidas, colega)                                                                                            |
| `common/CountStepper {label, value, onChange, min?, max?}`                                                                               | Contador − / + com alvos de 44px                                                                                                                                                  | Onboarding (tamanho do grupo)                                                                                                                                    |
| `common/ActionMenu {items, children}` / `ActionButton {action}`                                                                          | Ações secundárias num menu (itens de 44px) ou a mesma ação como botão/link; item `{key,label,icon,href?,onSelect?}`                                                               |
| `common/SettingRow` / `SettingSwitchRow`                                                                                                 | Linha "ícone? + título + descrição + controle livre" (`variant: 'plain' \| 'card'`); atalho com Switch                                                                            | Onboarding (permissões), Preferências (horário de sono, Google)                                                                                                  |
| `common/FormField {label, hint?, error?, inputProps?, children?}`                                                                        | Rótulo + Input 44px (ou controle próprio via render-prop) com `htmlFor`/`id` por `useId`                                                                                          | Novo compromisso, Horário de sono, onboarding, configurações do grupo, extra                                                                                     |
| `common/SegmentedControl {options, value, onChange, label, variant?: 'track' \| 'chips' \| 'compact'}`                                   | Escolha única (`radiogroup`, `data-state=on/off`, opção `{value,label,dotColor?,icon?}`)                                                                                          | Calendário (Visão/Grupo), Meu mês (filtro), Header (Membro/Gerente)                                                                                              |
| `common/DayTimeline {start, hours?, bands, markers, legend?}`                                                                            | Linha do tempo genérica (faixas `{start,end,tone,label,lane?}` + marcadores)                                                                                                      | Pré-visualização do lembrete (`ReminderTimeline`)                                                                                                                |
| `shift/DoubleFlag {variant?: 'corner'                                                                                                    | 'inline', label?}`                                                                                                                                                                | Selo "emendado" para o gerente (sem dizer onde é o outro plantão); `AvatarStack` aceita `flaggedIds`; ids vêm de `useDoubleShiftIds(manager)` / `doubleShiftIds` | Escala do grupo (dia, semana, lista, mês), Lotação (painel do dia) |
| `shift/ShiftLine {shift, label?}`                                                                                                        | Linha compacta de plantão: chip, dia, horário, rótulo                                                                                                                             | Trocas (recebidas e enviadas)                                                                                                                                    |
| `staffing/StaffingMiniBar {period, staffing}`                                                                                            | Barra de lotação (ícone + progresso + n/mín) na cor do nível                                                                                                                      | Gerente › Lotação                                                                                                                                                |
| `staffing/StaffingCount {slot, manager?}`                                                                                                | "escalados/mín" com bolinha de nível (gerente: selo com nível)                                                                                                                    | Escala do grupo (dia, semana, lista)                                                                                                                             |
| `staffing/StaffingDot {level}`                                                                                                           | Bolinha na cor do nível de lotação                                                                                                                                                | `StaffingCount`, célula do mês do grupo                                                                                                                          |

Helpers: `lib/format` (`dayLabel`, `shiftWhen`, `slugify`), `lib/csv` (`toCsv`), `lib/download` (`downloadFile`, `downloadCsv`).

### Padrão de estilização (CLAUDE.md › Todo componente é estilizável)

Todo componente de `components/**` (fora de `ui/`) aceita `className` (aplicado por último via `cn`), repassa `...props` (com `ref`) ao elemento raiz, marca as partes com `data-slot`, expõe `classNames` para partes internas e publica estados em `data-*`:

```tsx
export interface EmptyStateProps extends Omit<ComponentProps<'div'>, 'title'> {
  title: string;
  classNames?: Partial<Record<'root' | 'icon' | 'title', string>>;
}

export function EmptyState({ title, className, classNames, ...props }: EmptyStateProps) {
  return (
    <div data-slot="empty-state" {...props} className={cn('rounded-xl border p-6', classNames?.root, className)}>
      <p data-slot="empty-state-title" className={cn('font-medium', classNames?.title)}>{title}</p>
    </div>
  );
}

// uso: sobrescreve a raiz e uma parte sem tocar no componente
<EmptyState title="Vazio" className="py-4" classNames={{ title: 'text-lg' }} />
// estados por data-*: MonthGrid -> data-today / data-selected / data-outside na célula (`data-slot="month-cell"`)
<MonthGrid classNames={{ cell: 'data-[today]:bg-accent', dayNumber: 'text-sm', mark: 'h-1' }} />
```

Partes: `MonthGrid` (root, header, title, weekdays, weekday, grid, cell, dayNumber, content, marks, mark; `cellClassName` segue valendo), `ShiftCard` (root, link, icon, header, meta, swap, coworkers, footer), `ShiftChip`/`ShiftPairChip`, `PageHeader` (root, back, title, subtitle, actions), `EmptyState` (root, icon, title, description, action), `StatTile`, `UserAvatar`, `AvatarStack`, `AgendaList`, `PageSkeleton` (`variant: 'list'|'dashboard'`), `AppShell`. `PageSkeleton` é único (`ManagerGate` só o reexporta).

## Supabase (Fase 1)

**Variáveis** (`.env.local`, nunca commitado; a integração Vercel ↔ Supabase cria todas): o app lê só
`NEXT_PUBLIC_SUPABASE_URL` (ou `SUPABASE_URL`, exposta pelo `next.config.ts`) e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
(ou `NEXT_PUBLIC_SUPABASE_ANON_KEY`). Para trazer da Vercel: `npx vercel env pull .env.local`. Senão, copie de
Supabase › Project Settings › API (Project URL e Publishable key). A chave secreta/service role não é usada.

**Código:** `src/lib/supabase/` (`client.ts` navegador, `server.ts` Route Handlers, `proxy.ts` renovação de sessão),
`src/proxy.ts` (proxy do Next 16, protege as rotas), `src/app/auth/callback/route.ts`, `src/lib/auth/` (`routes.ts` e
`profile.ts`, `emailAuth.ts`, `codeSteps.ts` e `identities.ts` puros e testados; `emailApi.ts` com as chamadas de e-mail
e senha; `useAuthProfile.ts` com `useAuthProfile`, `signInWithGoogle`, `signOut`,
`updateMyProfile`). Regras A-07 a A-09 e A-27 em `docs/regras.md`. Telas de entrada em
`src/components/views/onboarding/` (`SignInPanel` e as telas `Email*`, `ConfirmEmail*`, `ForgotPassword*`, `NewPassword*`).

**Banco:** `supabase/migrations/20261201000000_profiles.sql` cria `public.profiles` (nome, e-mail, foto, fuso
`America/Sao_Paulo`, silêncio 22:00–06:00, `onboarded_at`), o trigger que cria o perfil no cadastro (com nome e foto do
Google, quando houver) e o RLS. Aplicar: colar no SQL Editor do painel e rodar, ou pela CLI:
`npx supabase login`, `npx supabase link --project-ref <ref>` e `npx supabase db push --remote` (sem `--remote` a CLI 3.5 manda para o banco local).

**Grupos (Fase 2):** `supabase/migrations/20261202000000_groups.sql` cria `groups`, `group_members` e
`group_join_requests` com RLS e as RPCs `create_group`, `find_group_by_invite`, `request_join`, `cancel_join_request`,
`decide_join_request`, `set_member_role` e `group_people` (regra A-10). `20261202010000_member_on_duty.sql` adiciona
`group_members.on_duty` (gerente pode não fazer plantão, G-09). No cliente, `src/lib/groups/`: `rows.ts`
(linhas), `api.ts` (wrappers finos, `groupPatchToRow`), `merge.ts` (`mergeRemote`, `groupFromInvite`, puros e
testados), `ids.ts` (uuid do usuário logado ↔ `u1`) e `useRemoteGroupsSync.ts` (busca o snapshot e aplica no store).
Contrato da fase em `docs/briefs/fase-2-grupos.md`.

**Escalas (Fase 3):** `supabase/migrations/20261205000000_schedules.sql` cria `schedule_patterns` (a **regra** da escala de
cada pessoa por grupo, uma ativa por pessoa/grupo) e `pattern_requests` (pedidos de mudança de quem já é membro), com RLS
(membro ativo lê as regras do grupo; pedidos só o dono e o gerente) e as RPCs `request_pattern` (gerente que faz plantão
aplica direto; membro cria pedido), `decide_pattern_request`, `cancel_pattern_request`; `decide_join_request` (aprovar
cria a regra do pedido de entrada) e `set_my_on_duty(false)` (desativa a regra) foram atualizadas. O jsonb do
`PatternDraft` é validado no banco (`pattern_fields`). **Plantões não são gravados**: cada cliente gera os plantões das
regras (as ativas e as desativadas, só até `ended_at`) com `generateShifts` (ids `sh_<patternId>_<yyyyMMddHH>`) em `src/lib/groups/mergeSchedules.ts`, preservando
plantões que mudaram de mãos (troca, falta, atestado, folga); extras locais de grupo real são descartados (os reais vêm de `mergeExtras.ts`). `migrateLocal.ts` envia uma única vez ao banco a escala local de quem já
tinha plantões num grupo real (store avisa com toast). Testes: `supabase/tests/database/schedules_rls.test.sql`. Regra A-11.

**Agenda pessoal (Fase 4):** `supabase/migrations/20261205020000_personal_events.sql` cria `personal_events` (título ≤ 120, `starts_at`,
`ends_at > starts_at`, `all_day`, `note` ≤ 500, `source` `manual`|`google` para a Fase 9) com RLS **só do dono** (ler, criar,
editar, apagar; `user_id` sempre o do token e `source` sempre `manual` pelo app, por grant de colunas). Nenhuma função
`security definer` lê a tabela e `group_people` não a toca: nem o gerente vê. O snapshot (`fetchSnapshot`) traz os compromissos
que terminam desde o começo do mês anterior e `mergeRemote` (`src/lib/agenda/personalEvents.ts`) substitui os do usuário pelos do
banco, mantendo os locais ainda não enviados. Criar com sessão guarda local `pending` com uuid e envia
(`createPersonalEventsSync` em `src/lib/mock/personalEventsSync.ts`); os antigos `pe_…` do aparelho sobem uma vez com uuid
determinístico (`migratedEventId`), reenvio inofensivo, falha não perde nada. Testes: `personal_events_rls.test.sql` (pgTAP),
`personalEvents.test.ts`, `personalEventsSync.test.ts`, `mergeEvents.test.ts`. Regra A-13.

**Trocas (Fase 5):** `supabase/migrations/20261206000000_swaps.sql` cria `shift_overrides` (só o plantão que mudou de mãos, id = o id
determinístico `sh_<regra>_<yyyyMMddHH>`; leitura por membros do grupo, **sem** o dono original), `shift_transfers` (a cadeia, só para
quem está nela e o gerente, T-06) e `swap_requests` (`swap`/`undo`/`return`; visíveis ao solicitante, ao alvo e aos gerentes). Escrita só
pelas RPCs `request_swap`, `request_undo`, `request_return`, `accept_swap`, `reject_swap`, `cancel_swap` e `expire_swap_requests`
(`security definer`, `search_path ''`, sem `execute` para `anon`). O banco **valida que o plantão existe**: `pattern_starts` e
`generated_shift` são o porte em SQL de `generateShifts` (ciclo, paridade e dias da semana no fuso do grupo; regra inativa só vale
antes de `ended_at`), ou o plantão já tem override. O **aceite é uma transação**: trava pedido e plantões, revalida dono atual,
antecedência (T-05), regras de desfazer/devolver e a sobreposição de quem recebe cada plantão em QUALQUER grupo
(`user_shifts_between`/`has_shift_overlap`), grava overrides + cadeia e invalida os outros pedidos pendentes dos mesmos plantões.
Pedido pendente cujo plantão começou expira (`expire_swap_requests`; a Fase 8 pode agendá-la no `pg_cron`). No cliente:
`src/lib/groups/swapsApi.ts` (leituras e RPCs), `rpc.ts` (`callRpc`), `mergeTransfers.ts` (puro: `toOverrideShift`, `toSwapRequest`,
`markPendingSwaps`) e `mock/remoteSwapActions.ts` (grupo real vai ao banco; sem grupo real cai no mock local). O snapshot
traz overrides (com a cadeia que o RLS permite) e pedidos; `mergeRemote` aplica (override vence o gerado, descarta trocas locais
de grupo real). Testes: `swaps_rls.test.sql` (pgTAP), `mergeTransfers.test.ts`, `remoteSwapActions.test.ts`.
Regra A-14.

**Faltas, atestados e folgas (Fase 6):** `supabase/migrations/20261207000000_absences_leaves.sql` reaproveita `shift_overrides` (a linha é criada por
`lock_shift_overrides`) com os status novos `absent` (falta OU atestado) e `day_off`; **não há `medical_leave` no banco**, porque a tabela
é legível por todo o grupo. O tipo (falta/atestado) e a observação ficam em `shift_absences` e os pedidos em `leave_requests`, ambas com
RLS de leitura só da pessoa e dos gerentes do grupo (V-06: colega comum vê só "Ausente"; sem upload de atestado). RPCs `security definer`
(`search_path ''`, sem `execute` para `anon`): `set_shift_absence` (falta só depois do início; atestado a qualquer momento; corrige se já
existe), `clear_shift_absence`, `request_leave`, `cancel_leave` e `decide_leave` (aprovar é uma transação: trava, revalida dono/status/início,
grava `day_off` e expira os pedidos de troca pendentes). Quem registra/corrige/remove falta e atestado: a pessoa e qualquer gerente do grupo.
`user_shifts_between` passou a contar `absent` na sobreposição. No cliente: `groups/absencesApi.ts` (leituras e RPCs), `groups/mergeAbsences.ts`
(`toAbsence`, `toLeaveRequest`, `mergeAbsences`, `applyAbsenceTypes`), `schedule/absenceRules.ts` (`absenceTimingError`, `canSeeAbsenceType`,
`canManageAbsence`, `isMaskedAbsence`) e `mock/remoteAbsenceActions.ts`. O snapshot traz `absences` e `leaves`; faltas e folgas locais de grupo
real são descartadas (T-08). Os contadores ("Meu mês", relatório e CSV) continuam em `monthlyStats` sobre o estado mesclado (sem view
`monthly_stats`, G-03). Testes: `absences_leaves_rls.test.sql` (pgTAP), `mergeTransfers.test.ts`, `remoteAbsenceActions.test.ts`,
`absencesApi.test.ts`, `absenceRules.test.ts`. Regra A-15.

**Notificações (Fase 8):** `supabase/migrations/20261209000000_notifications.sql` cria `notifications` (a pessoa lê só as suas já vencidas, `send_at <= now()`), `notification_prefs` e `push_subscriptions` (só o dono lê), as RPCs `mark_notification_read`, `mark_all_notifications_read`, `set_notification_prefs`, `save_push_subscription`, `delete_push_subscription` e o porte em SQL do cálculo de `send_at` (`notif_windows`, `notif_event_send_at`, `notif_reminder_at`). `20261209010000_notification_events.sql` cria, por **triggers** nas tabelas dos eventos (decisão: nenhuma RPC antiga foi reescrita), os avisos de entrada/mudança de escala, trocas, folgas, falta/atestado (o texto nunca diz o tipo, V-06), extras e ofertas, mais `generate_shift_reminders()` (lembretes idempotentes, `reminder:<id do plantão>`) e `claim_due_notifications()` (usada só pela Edge Function). `supabase/functions/dispatch-notifications` (Deno, `npm:web-push`) envia o push das vencidas, marca `sent_at` e apaga inscrição que responde 404/410. `supabase/cron/notifications.cron.sql` agenda tudo (pg_cron + pg_net) e **não** é uma migration. No app: `groups/notificationsApi.ts`, `groups/mergeNotifications.ts`, `mock/remoteNotifications.ts`, cartão `views/notifications/PushCard`. Testes: `notifications_send_at.test.sql`, `notifications_events.test.sql`, `mergeNotifications.test.ts`, `remoteNotifications.test.ts`, `push.test.ts`. Regras N-01..N-07 e A-17.

**Escala sem grupo:** `supabase/migrations/20261214000000_personal_schedule.sql` (aplique depois das anteriores; não edita nenhuma já aplicada). Cada escala pessoal é um grupo de uma pessoa só (`groups.kind = 'personal'`, `invite_code` nulo, o dono é a única `manager` com `on_duty`), então regras, ids de plantão, sobreposição, lembretes e falta/atestado reaproveitam o que já existe. Tabelas novas só do dono (RLS): `personal_contacts` (nome livre, cor e ícone de conjunto fechado) e `personal_swaps`; `shift_overrides.status` ganhou `given_away`. Triggers de guarda: `guard_team_group` (sem trocas, extras, ofertas, pedidos de folga ou de entrada no grupo pessoal) e `guard_personal_members`. RPCs `security definer` (`search_path ''`, sem `execute` para `anon`): `create_personal_schedule` (até 20 por pessoa), `set_personal_schedule`, `end_personal_schedule` (passados ficam), `delete_personal_schedule`, `set_personal_day_off`, `register_personal_swap`, `undo_personal_swap`. Criar ou mudar a escala não bloqueia por sobreposição, só avisa (`20270101000000_personal_overlap_allowed.sql`, A-26). A troca aceita não dizer com quem (`20270102010000_personal_swap_optional_person.sql`, A-29). No cliente: `src/lib/personal/` (contatos e trocas), `groups/personalApi.ts`, `groups/mergePersonal.ts`, `mock/remotePersonalActions.ts`, `schedule/personalOverlap.ts`, `src/components/personal/` e `views/calendar/PersonalShiftActions.tsx`. Teste: `supabase/tests/database/personal_schedule.test.sql` (pgTAP). Regras P-09, V-08 e A-22; plano em `docs/briefs/escala-individual.md`.

**Ações rápidas da escala pessoal:** `supabase/migrations/20261215000000_personal_quick_actions.sql` (depois da anterior). `set_personal_days_off` (férias: folga em vários plantões numa transação), `add_personal_extra` (plantão extra avulso numa escala pessoal: dia, turno, início e duração; bloqueia sobreposição) e `remove_personal_extra`. No cliente: "Marcar férias" (`components/personal/VacationDialog`, lógica em `lib/personal/vacation.ts`), "Marcar extra" (`PersonalExtraDialog`) e as ações por plantão no painel do dia (`views/calendar/PersonalDayActions`). Pedidos (`/pedidos`, `/trocas/nova`…) passam por `components/personal/TeamOnlyGate`: sem grupo de equipe, mostra o que dá para fazer direto. Teste: `supabase/tests/database/personal_quick_actions.test.sql`. Regras P-09 e A-23.

### Notificações em produção (passos do dono do projeto)

Nada disto roda sozinho; as chaves **nunca** vão para o repositório.

1. **Migrations:** aplique `20261209000000_notifications.sql` e `20261209010000_notification_events.sql` (SQL Editor, ou `npx supabase db push --remote` com o projeto linkado).
2. **Chaves VAPID:** `node scripts/generate-vapid-keys.mjs` imprime `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY` (par novo; guarde a privada só nos segredos).
3. **Segredos da função** (um valor forte para o cron, ex.: `openssl rand -hex 32`):
   `npx supabase secrets set --project-ref <ref> VAPID_PUBLIC_KEY=<pública> VAPID_PRIVATE_KEY=<privada> VAPID_SUBJECT=mailto:<seu e-mail> CRON_SECRET=<segredo do cron>`
4. **Vercel:** crie a variável `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (Production e Preview) com a chave **pública** e faça um novo deploy (é lida no navegador ao ativar os avisos).
5. **Deploy da função:** `npx supabase functions deploy dispatch-notifications --no-verify-jwt --project-ref <ref>` (sem JWT porque quem chama é o cron; a função se protege pelo cabeçalho `x-cron-secret`).
6. **Agendamento:** abra `supabase/cron/notifications.cron.sql`, troque `<URL_DO_PROJETO>` e `<CRON_SECRET>` (o mesmo do passo 3; não commite com os valores) e rode no SQL Editor. Se `create extension` falhar, ligue `pg_cron` e `pg_net` em Database › Extensions. Ele agenda o push (a cada minuto, mas só chama a função se houver notificação vencida, A-19), os lembretes (a cada hora) e a expiração de pedidos de troca (a cada minuto). Pode ser rodado de novo: os segredos do Vault só são criados se ainda não existem.
7. **Conferir:** em Mais › Notificações › Preferências ligue "Avisos neste aparelho" (no iPhone: iOS 16.4+, "Adicionar à Tela de Início" e abrir pelo ícone); crie um pedido de teste para si mesmo/colega; `select jobname, status, return_message from cron.job_run_details order by start_time desc limit 10;` e `select status_code, error_msg from net._http_response order by created desc limit 10;` mostram as execuções.

**Local:** `npx supabase db reset` aplica as migrations; `npx supabase test db` roda o pgTAP (inclui as notificações). Para a função: `npx supabase functions serve --env-file supabase/functions/.env --no-verify-jwt` (o `.env` local é ignorado pelo git; gere chaves de teste com o script do passo 2 e defina `CRON_SECRET`, `VAPID_SUBJECT`) e `curl -X POST -H "x-cron-secret: <segredo>" http://127.0.0.1:54321/functions/v1/dispatch-notifications`.

**Local (banco):** `supabase/config.jsonc` (gerado por `supabase init`; a CLI 3.5 usa JSONC em vez de `config.toml`).
`npx supabase start` (precisa de Docker) sobe banco e auth locais e aplica as migrations. Para o Google local, defina no ambiente
`SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` e `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET`. Os testes de RLS ficam em
`supabase/tests/database/` e rodam com `npx supabase test db`. Os e-mails com os códigos não saem da máquina: leia em
http://127.0.0.1:54324 (Mailpit). Depois de mudar `config.jsonc`, rode `npx supabase stop` e `npx supabase start`.

**Painel do Supabase › Authentication › URL Configuration:** Site URL do domínio de produção e Redirect URLs com
`http://localhost:3000/**`, `http://localhost:3111/**` (porta do preview) e os domínios publicados (`https://…/**`).

## Foto de perfil

A foto enviada pela pessoa (A-30) fica no bucket público `avatars`, em `<id do usuário>/avatar.jpg`.

**Produção:** aplique `20270103000000_avatar_photos.sql` (SQL Editor, ou `npx supabase db push --remote` com o projeto linkado) **antes** de publicar o código. A migration cria o bucket e as permissões; não há nada para configurar no painel.

**Excluir uma conta (a pedido):** apagar o usuário não apaga a foto. No painel do Supabase, em Storage › `avatars`, apague a pasta com o id do usuário e só depois apague o usuário em Authentication.

## Login com e-mail em produção (passos do dono do projeto)

Faça tudo isto **antes** de publicar o código. O `supabase/config.jsonc` vale só para o banco local: em produção as
opções ficam no painel do Supabase.

1. **SMTP próprio** (Authentication › Emails › SMTP Settings): escolha um serviço de envio de e-mails e
   cadastre servidor, usuário, senha e remetente. O envio padrão do Supabase só entrega para a equipe do projeto, 2 por
   hora.
2. **Templates** (Authentication › Emails › Templates; o painel só libera a edição depois do SMTP próprio): em "Confirm
   signup" e "Reset password", cole o assunto (em `supabase/config.jsonc`) e o conteúdo de
   `supabase/templates/confirmation.html` e `recovery.html`. Os dois precisam mostrar `{{ .Token }}` e não ter link.
3. **Provedor Email** (Authentication › Sign In / Providers › Email): ligado, com **"Confirm email" ligado**, senha
   mínima **8** e código (Email OTP) de **6** dígitos, com validade de **3600** segundos (os e-mails dizem
   1 hora). Deixe "Require current password" desligado.
4. **"Confirm phone" ligado** (Authentication › Sign In / Providers › Phone), mesmo com o login por celular desligado:
   sem ele, o cadastro revela se um e-mail já tem conta.
5. **Manual linking** ligado (Authentication › Sign In / Providers): sem ele, quem usa e-mail não conecta o Google
   Agenda.
6. **Limites** (Authentication › Rate Limits): ajuste os e-mails por hora ao volume esperado e ao plano do serviço de
   envio.

## Google Agenda (Fase 9, só leitura desde a 9b)

Integração opcional, **só leitura**, ligada pelo usuário em Mais › Notificações › Preferências › "Google Agenda" (V-05, A-18). **Importa** os eventos da agenda principal (do começo do mês anterior até +4 meses, a janela padrão de `schedule/window.ts`) para `personal_events` com `source = 'google'`, só título, horário e dia inteiro (parâmetro `fields`, sem convidados, descrição nem local). **O app não escreve nada no Google**: plantões vivem só no app (fonte única) e os avisos vêm do próprio app (push e sininho). Decisão de 2026-12-06: a exportação da Fase 9 (agenda "Plantões") foi removida porque criava uma segunda agenda para manter atualizada sem necessidade. Conectado = importando (sem opções); sincroniza a cada 15 min ou em "Sincronizar agora".

**Consentimento (decisão A-18):** o login continua só com os escopos básicos. "Conectar com o Google" chama `signInWithOAuth` do Supabase de novo com `scopes` (só `calendar.events.readonly`), `access_type=offline`, `prompt=consent`, `include_granted_scopes=true` e `login_hint` (e-mail da conta atual). Conta de e-mail e senha, sem Google ligado, usa `linkIdentity` com os mesmos escopos (A-27), para não trocar de usuário. **Por que não `linkIdentity` para quem já tem Google, nem um OAuth próprio:** `linkIdentity` não liga a mesma conta Google duas vezes, e um fluxo próprio exigiria o segredo do cliente no servidor do Next e outra URL de redirecionamento; `signInWithOAuth` usa o provedor já configurado, e o Supabase devolve `provider_refresh_token` uma única vez na troca do código. A volta é `/auth/callback?connect=google_calendar`: a rota (servidor) confere que a sessão continua sendo do **mesmo usuário** (se a pessoa escolheu outra conta Google, encerra a sessão e volta ao login com aviso, sem guardar nada), chama a RPC `save_google_connection` e redireciona às Preferências (`?google=conectado`), que dispara a primeira sincronização. **O token** vai direto do servidor do app para o **Supabase Vault** (cifrado); nunca chega ao navegador nem a uma tabela legível; só a Edge Function (`service_role`) o lê por `google_get_refresh_token`.

**Banco** (`supabase/migrations/20261210000000_google_calendar.sql` e, na 9b, `20261213000000_google_import_only.sql`): `google_integrations` (RLS só do dono; o app lê só `user_id`, `status`, `granted_scopes`, `last_sync_at`, `last_error`, `updated_at`; `vault_secret_id`, `next_sync_at` e `sync_lock_until` sem grant; sem escrita direta), `personal_events` ganha `external_id` e `external_updated_at` (índice único `(user_id, external_id)`, check `source = 'google'` ⇔ `external_id`), e o app só edita e apaga os `manual` (policies; o insert já exigia `source = 'manual'`). RPCs `security definer` (`search_path ''`, sem `execute` para `anon`): do app `save_google_connection`, `disconnect_google`; internas (só `service_role`) `google_purge(p_user, p_reason)`, `google_get_refresh_token`, `google_claim_due`, `google_try_lock`, `google_unlock`. **Fila (decisão):** só o relógio: o cron chama a função a cada minuto e `google_claim_due` entrega quem venceu (`next_sync_at <= now()`), reagendando para daqui a 15 min. A migration da 9b removeu `google_event_links`, as colunas `calendar_id`, `export_enabled` e `import_enabled`, `google_sync_shifts`, `set_google_options` e as triggers/funções de "sujo" da escala (quem tinha a importação desligada foi desconectado).

**Edge Function** `supabase/functions/google-sync` (Deno) com a lógica pura em `supabase/functions/_shared/` (`googleTime`, `googleImport`, `googleApi`, `googleSync`, `googleRetry`, testada no Vitest em `src/lib/google/` com `fetch` e banco simulados; o cliente `src/lib/google/` tem escopo, estados e textos puros). Modos: **app** (JWT do usuário): `{"action":"sync"}` sincroniza agora (ignora se sincronizou há menos de 10 s), `{"action":"disconnect"}` revoga o token no Google e chama `google_purge` (nada é escrito nem apagado na agenda do Google); **cron** (`x-cron-secret`): sincroniza quem venceu. Sincronização de um usuário: renova o access token (`invalid_grant` → integração vira "desconectada" com aviso e some token e importados; o app continua normal); **importa** a agenda principal (singleEvents, só os campos necessários), insere/atualiza/remove por `external_id` (listagem incompleta nunca apaga). Cada rodada roda sob uma trava por usuário (`google_try_lock`/`google_unlock`, migration `20261212000000_google_sync_lock.sql`: app e cron nunca juntos) e as chamadas ao Google repetem com espera em limite de taxa e 5xx (`_shared/googleRetry.ts`). Evento importado é **só leitura no app** (sem editar nem excluir; para mudar, edite no Google). Desligar apaga importados e token.

### Google Agenda em produção (passos do dono do projeto)

Nada disto roda sozinho; client ID/secret e chaves **nunca** vão para o repositório.

1. **Google Cloud Console** (o mesmo projeto do login com Google): em APIs e serviços › Biblioteca, **ative a "Google Calendar API"**.
2. **Tela de consentimento OAuth** (Google Auth Platform › Acesso a dados): adicione o escopo `https://www.googleapis.com/auth/calendar.events.readonly` e **remova o escopo `https://www.googleapis.com/auth/calendar.app.created`** (o app não pede mais). **Atenção:** `calendar.events.readonly` é um escopo **sensível**: para o público em geral o Google exige **verificação do app** (vídeo de demonstração, política de privacidade com o texto de Uso Limitado já presente em `/privacy-policy`, domínio verificado). Até ser verificado, o app fica em modo "Teste" e **só os usuários de teste** (adicione os e-mails em Público) conseguem conectar, com a tela de "app não verificado".
3. **Redirect URIs:** nenhuma nova. O consentimento passa pelo Supabase Auth, que usa o mesmo redirect do login (`https://<ref>.supabase.co/auth/v1/callback`, já cadastrado no cliente OAuth). Em Supabase › Authentication › URL Configuration, mantenha `https://<seu domínio>/**` nas Redirect URLs (a volta `/auth/callback?connect=google_calendar` está dentro disso).
4. **Migrations:** aplique `20261210000000_google_calendar.sql`, `20261211000000_google_cron_toggle.sql`, `20261212000000_google_sync_lock.sql` e, na 9b, `20261213000000_google_import_only.sql` (SQL Editor, ou `npx supabase db push --remote` com o projeto linkado; quem já aplicou as três primeiras só precisa da última). Ela usa o Vault, que já vem ativo no Supabase. **Antes ou junto, faça o deploy da função (passo 6):** a função antiga usa colunas e RPCs que a migration remove.
5. **Segredos da função** (o client ID/secret são os do provedor Google do Supabase Auth, o mesmo cliente OAuth; o `CRON_SECRET` é o mesmo da `dispatch-notifications`):
   `npx supabase secrets set --project-ref <ref> GOOGLE_CLIENT_ID=<client id> GOOGLE_CLIENT_SECRET=<client secret> CRON_SECRET=<segredo do cron>`
6. **Deploy da função:** `npx supabase functions deploy google-sync --no-verify-jwt --project-ref <ref>` (sem verificação automática de JWT porque a função atende o app e o cron; ela confere o JWT do usuário ou o `x-cron-secret` dentro do código).
7. **Agendamento:** abra `supabase/cron/google-sync.cron.sql`, troque `<URL_DO_PROJETO>` e `<CRON_SECRET>` (só se você ainda não rodou o `notifications.cron.sql`: os dois segredos do Vault são reaproveitados; não commite com valores) e rode no SQL Editor. Agenda `google-sync` a cada minuto e deixa o job ativo só se houver agenda conectada (A-19: a trigger de `google_integrations` liga/desliga sozinha depois; o job só chama a função se alguém estiver vencido).
8. **Conferir:** com um usuário de teste, em Mais › Notificações › Preferências toque em "Conectar com o Google", marque a permissão de agenda e confira os eventos em Agenda pessoal (nada deve aparecer de novo no seu Google); `select jobname, status, return_message from cron.job_run_details order by start_time desc limit 10;` e `select status_code, error_msg from net._http_response order by created desc limit 10;` mostram as execuções do cron.
9. **Quem já usava a versão com exportação (opcional):** a agenda "Plantões" criada antes continua no Google da pessoa (sem o escopo antigo o app não consegue apagá-la); a pessoa pode apagá-la em calendar.google.com. O acesso antigo (`calendar.app.created`) também pode ser revogado em myaccount.google.com/permissions; ao conectar de novo, o app pede só a leitura.

**Local:** `npx supabase db reset` + `npx supabase test db` (`google_calendar.test.sql`, `google_cron_toggle.test.sql`, `google_sync_lock.test.sql`). Para a função: `npx supabase functions serve --env-file supabase/functions/.env --no-verify-jwt` (o `.env` local é ignorado pelo git; defina `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e `CRON_SECRET`). O fluxo real do Google precisa de credenciais e de um usuário de teste: os testes automáticos usam `fetch` simulado.

## Rotas

Fora do shell: `/login` (pública; Google ou e-mail e senha, tudo na mesma rota; mostra aviso com `?erro=login`), `/auth/callback` (pública), `/privacy-policy` e `/terms-of-service` (públicas, estáticas; exigidas pela verificação OAuth do Google; texto em `src/components/views/legal/`), `/onboarding`, `/escala/nova` (aceita `?group=<id>`, `?join=1&group=<id>&code=<código>` (entrar por convite, com ou sem `from=onboarding`), `?personal=new` ou `?personal=<id>` para a escala pessoal). Dentro de `(app)` (shell com bottom nav no mobile / sidebar em md+): `/calendario`, `/escala` (Minhas escalas), `/escala/adicionar` (Adicionar escala: pessoal, entrar com código ou criar grupo), `/grupo`, `/plantao/[id]`, `/pedidos` (abas Trocas/Folgas/Extras; `/trocas` redireciona), `/pedidos/folga/nova`, `/pedidos/extra/nova`, `/trocas/nova`, `/gerente/pedidos`, `/agenda`, `/meu-mes`, `/notificacoes`, `/notificacoes/preferencias`, `/gerente`, `/gerente/extra`, `/gerente/relatorio`, `/gerente/membros`, `/mais`. `/` é a landing page pública (quem já tem sessão é redirecionado para `/calendario`, assim como em `/login`). Tudo exceto `/`, `/login`, `/auth/callback`, `/privacy-policy` e `/terms-of-service` exige sessão (`src/proxy.ts`). Todas as rotas têm tela real; o `common/Placeholder` ("Em construção") continua disponível para rotas novas.

Dicas Next 16 (`cacheComponents`): hooks de URL (`usePathname`, `useSearchParams`) em componentes cliente precisam estar dentro de `<Suspense>`; em `plantao/[id]` use `useParams()` num componente cliente (ou `await params` dentro de Suspense).

## PWA

`src/app/manifest.ts` + ícones em `public/` + `public/sw.js` (A-05, A-17). O service worker faz duas coisas: **Web Push** (recebe o aviso, mostra a notificação e abre o app no `link`) e **offline seguro**: guarda só assets estáticos (`/_next/static/**`, ícones) e a página `public/offline.html` (pt-BR, com a marca); sem rede, abrir uma tela mostra essa página. **Nunca** guarda HTML de páginas logadas, `/api/**`, `/auth/**`, RSC nem respostas do Supabase (outra origem): o aparelho pode ser compartilhado. A política (o que pode ir para o cache) é `public/cache-policy.js`, carregada pelo worker com `importScripts` e testada em `src/lib/pwa/cachePolicy.test.ts`; mude `CACHE_VERSION` nela para descartar o cache antigo (o `activate` apaga os caches `meu-plantao-*` antigos). O registro é `lib/pwa/ServiceWorkerRegister` (só em produção, `/sw.js?offline=1`); em `next dev` o worker só trata push, para o cache não esconder os chunks de desenvolvimento. O push registra o mesmo arquivo (`lib/notifications/pushClient.ts`). `next.config.ts` serve `/sw.js`, `/cache-policy.js` e `/offline.html` sem cache HTTP e o proxy não os intercepta.

**Cores da marca (M-05):** marinho `#24306e` e âmbar `#ffb347` entram por tokens em `src/app/globals.css` (`--primary`, `--brand`, `--ring`, `--accent`, `--sidebar-*`, claro e escuro); `theme_color`/manifest vêm de `src/lib/ui/theme.ts`. `public/offline.html` repete as cores como variáveis CSS (é estático, fora do Tailwind).

## Testes e2e (Playwright, H-01)

`npm run test:e2e` roda os fluxos principais no Chromium em 375×812. **Fora do `npm run check`, do pre-push e do CI**, porque precisa de Docker. Roda só no ambiente local: sobe `next build` + `next start` na porta 3200 (`E2E_PORT` muda; nunca a 3111 do preview; não rode junto com `next dev`, que usa o mesmo `.next`) apontando para o **Supabase local** (`npx supabase start`; as chaves vêm de `npx supabase status` ou de `E2E_SUPABASE_URL`/`E2E_SUPABASE_PUBLISHABLE_KEY`/`E2E_SUPABASE_SERVICE_KEY`; qualquer URL que não seja 127.0.0.1/localhost aborta). Na primeira vez: `npx playwright install chromium`.

- **Login:** `e2e/global-setup.ts` cria 3 usuários no banco local (admin API com a service role **local**, só no setup; o app nunca a recebe), faz login por senha e grava os cookies do `@supabase/ssr` em `e2e/.auth/<pessoa>.json` (storageState, ignorado pelo git). Não existe login só de teste no app. O teardown apaga os usuários e o grupo.
- **Specs** (`e2e/`): `01-grupo` (gerente cria grupo e escala, membros entram pelo código, gerente aprova, calendário mostra plantões; projeto `grupo`, os demais dependem dele), `02-troca` (pedido, aceite e "Trocado com"), `03-extra` (gerente convoca extra num turno descoberto e o membro aceita), `04-sem-rolagem` (`scrollWidth <= 375` nas telas principais), `05-offline` (sem rede mostra a página offline; o cache só tem assets), `06-escala-pessoal` (usuário novo criado na hora por `support/newUser.ts`: "Só minha escala" → cadastro 12x36 → plantões no calendário → troca com e sem colega → folga → `/grupo` vazio), `07-editar-escala-pessoal` (editar vale na hora, bater com outra escala só avisa e o assistente abre limpo em cada escala), `08-ver-o-ano` (ano inteiro, mês antigo com uma falta vinda do banco, mês dois anos à frente e o plantão distante depois de recarregar), `09-login-email` (cadastro com código lido no Mailpit, onboarding com nome, sair, entrar com senha, senha errada e nova senha). Seletores por papel/texto em pt-BR, sem `waitForTimeout`. O Vitest ignora `e2e/`.

- **Testar à mão com o banco local:** o `.env.local` aponta para produção. Para o `npm run dev` usar o Supabase local (ex.: antes de aplicar uma migration nova), crie `.env.development.local` (ignorado pelo git) com `NEXT_PUBLIC_SUPABASE_URL`/`SUPABASE_URL` = `http://127.0.0.1:54321`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` local e as chaves secretas vazias; apague-o depois. No banco local, crie a conta em `/login` com e-mail e leia o código no Mailpit (http://127.0.0.1:54324).

## Quality gates

Antes de commitar/enviar rode `npm run check` (typecheck, lint, format:check, test:coverage, dup). Veja `CLAUDE.md` e `docs/quality/baseline.md`.

## Cadeia de transferências, desfazer e pedir de volta

- `Shift.history?: ShiftTransfer[]` (`types.ts`): `{ type: 'swap'|'cover'|'undo'|'return'|'extra'|'leave', fromUserId, toUserId, at, requestId? }`. `originalUserId` nunca muda; `assignedUserId` = quem está com o plantão. `acceptSwap`, extra (convite/oferta) e folga aprovada registram entradas; a contrapartida da troca também (`swap`). Sem `history`, `historyOf` sintetiza uma troca se original != atribuído.
- `lib/schedule/transfers.ts` (puro): `transferChain`, `chainPath`, `transferSummary` ("Trocado com X" / "Original de X · com Y (2 trocas)"), `canSeeChain` (quem está na cadeia ou gerente do grupo), `noticeOk`/`noticeLabel`/`noticeHoursOf`, `canUndo`, `canRequestReturn`, `transferOptions`, `returnCandidates`, `transferShift`.
- Em grupo real, `history` vem de `shift_transfers` (só quem está na cadeia e o gerente recebem; para os demais o plantão chega sem `history` e com `originalUserId` = quem está com ele) e `swaps` vem de `swap_requests` (A-14).
- `SwapRequest.kind?: 'swap'|'undo'|'return'` (ausente = swap), no mesmo fluxo/aba Trocas de `/pedidos`. `undo`: `undoOfSwapId`, só troca direta aceita cujo último evento, nos dois plantões, é ela; aceitar reverte os dois (entradas `undo`). `return`: `requesterShiftId` é o plantão com quem está hoje (`targetId`), `offeredShiftIds` são plantões do solicitante dados em contrapartida; aceitar devolve só esse plantão (`return`). Mensagem obrigatória; `requestUndo`/`requestReturn` e `acceptSwap` (despacha por tipo) em `mock/actions/transfers.ts`; notificações via `quietNotif` (silêncio).
- `Group.minChangeNoticeHours` (padrão 48, editável em `/gerente/membros`): só dá para pedir se faltar MAIS que isso; passado/iniciado nunca. Botões desabilitados com explicação; `NegotiationNotice` (common) aparece antes de enviar (troca, desfazer, devolver).
- UI: `shift/TransferTimeline` (linha do tempo com fotos), `views/calendar/{TransferActions,TransferRequestDialog}`, `views/swaps/TransferRequestCard` (recebidos/enviados), `views/swaps/OfferedDates`.

## Folgas e ofertas de extra

`LeaveRequest` / `ExtraOffer` (`types.ts`), actions em `mock/actions/requests.ts` (`requestLeave`, `cancelLeave`, `decideLeave`, `offerExtra`, `cancelExtraOffer`, `decideExtraOffer`; expostas no store) e seletores em `mock/requestSelectors.ts` (`pendingForGroup`, `staffingIfLeave`, `extraOpportunities`, `volunteersFor`...). Em grupo real (Fase 6, A-15) `requestLeave`/`cancelLeave`/`decideLeave` vão ao banco (`leave_requests`, `decide_leave` transacional). **Extras reais (Fase 7, A-16, `supabase/migrations/20261208000000_extras.sql`):** `extra_shifts`, `extra_assignments` e `extra_offers` com RLS (membros leem o extra e quem aceitou; convidados e recusas só o gerente e a própria pessoa; ofertas só a pessoa e os gerentes) e RPCs `create_extra`, `respond_extra` (transação: vagas, convite, início, sobreposição em qualquer grupo), `cancel_extra`, `create_extra_offer`, `cancel_extra_offer`, `decide_extra_offer` (transação: cria o extra da pessoa). `user_shifts_between` conta os extras aceitos. Cliente: `groups/extrasApi.ts`, `groups/mergeExtras.ts`, `mock/remoteExtraActions.ts`; testes `supabase/tests/database/extras_rls.test.sql`, `mergeExtras.test.ts`, `remoteExtraActions.test.ts`. Folga aprovada vira `ShiftStatus` `day_off` (tom `off`, "Folga"); `monthlyStats.daysOff`. Notificações usam `computeEventSendAt` (silêncio). Telas do membro em `views/requests/`, do gerente em `views/manager/` (`PendingRequestsView`, `ExtraVolunteers`).

## Pedidos de escala

`PatternRequest` / `PatternDraft` e `GroupMember.status` (`'pending'` = aguardando o gerente; ausente = ativo) em `types.ts`. Actions em `mock/actions/patternRequests.ts` (`requestPattern`, `decidePattern`, `cancelPatternRequest`; no store: `requestPattern` devolve `{ id, applied }`, `decidePattern` devolve `ActionResult`). Gerente mudando a própria escala aplica direto (`createPattern`); os demais criam pedido pendente, e só a aprovação gera os plantões (regras G-04, G-05). Seletores: `pendingPatternRequestsForGroup`, `patternRequestForUser` e `pendingForGroup`/`pendingCountForGroup`/`pendingRequestsForUser` (incluem pedidos de escala) em `mock/requestSelectors.ts`; `scheduleOverview` em `mock/scheduleSelectors.ts`; `patternSummary` ("12x36 · 07h–19h") em `lib/schedule/patternSummary.ts`. `membersOfGroup`, `groupsForUser` e `roleIn` ignoram membros pendentes. Telas: `/escala` (`views/onboarding/MyScheduleView`; a central "Minhas escalas" em Mais é `common/MySchedulesCard`, alimentada por `buildScheduleList` em `lib/schedule/scheduleList.ts`) e aba "Escalas" em `/gerente/pedidos` (`PatternDecisionCard`).
