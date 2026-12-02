# Fase 2 · Gerente só de gestão (G-09)

Pedido do usuário: quem cria o grupo muitas vezes **só gerencia** e não faz plantão. Não faz sentido pedir escala nem
Google Agenda para essa pessoa.

## Regra G-09 (decidida)

- Cada vínculo tem `onDuty` ("faz plantão neste grupo"). Membro comum **sempre** faz plantão; só gerente pode ter
  `onDuty: false` ("Só gestão").
- Ao criar o grupo, o onboarding pergunta "Você também faz plantão neste grupo?" com duas opções (`SelectableRow`):
  **"Não, só vou gerenciar"** (padrão) e "Sim, também faço plantão".
- Só gestão: o passo Permissões mostra só Notificações (sem Google Agenda); o último passo não oferece cadastrar escala
  — mostra "Grupo pronto" com "Convidar a equipe" (`/gerente/membros`) e "Ir para o painel" (`/gerente`).
- Quem só gerencia fica **fora** de: candidatos e convites de extra, listas de colegas para troca/transferência/
  devolução, contagens do relatório por pessoa, aviso de "escala não cadastrada" (`MissingPatternNotice`) e seletor de
  grupo do assistente de escala. Continua gerente em tudo (pedidos, lotação, membros, configurações) e aparece na
  lista de membros com o selo "Só gestão".
- Mudar depois: em `/gerente/membros`, na própria linha, o gerente liga/desliga "Também faço plantão neste grupo".
  Ligar leva ao cadastro de escala (`/escala/nova?group=<id>`). Desligar com escala ativa: pede confirmação e desativa
  a escala local (plantões futuros desse grupo deixam de aparecer; passados ficam). Rebaixar um gerente a membro volta
  `onDuty` para true.
- Em "Minha escala" (`/escala`), grupo em que a pessoa só gerencia mostra "Você só gerencia este grupo" com o botão
  "Também faço plantão".

## Banco — `supabase/migrations/20261202010000_member_on_duty.sql` (agente A)

- `alter table public.group_members add column if not exists on_duty boolean not null default true` + check
  `(on_duty or role = 'manager')` (nome `group_members_on_duty_manager_only`).
- `create_group(...)` ganha `p_on_duty boolean default true` no fim (drop da assinatura antiga + create; refaça
  revoke/grant da nova assinatura). O criador entra com esse valor.
- Nova RPC `set_my_on_duty(p_group uuid, p_on_duty boolean) returns void` (security definer, `search_path = ''`,
  exige login): só para o **próprio** vínculo e só se for gerente (senão "Só gerentes podem deixar de fazer plantão.").
  revoke de public/anon, grant a authenticated.
- `set_member_role`: ao rebaixar a `member`, grava também `on_duty = true`.
- Testes em `supabase/tests/database/groups_on_duty.test.sql`: criar com `p_on_duty false`; membro não consegue
  `set_my_on_duty(false)`; gerente consegue; rebaixar volta a true; check impede membro com false; anon sem execute.
  `npx supabase db reset` + `npx supabase test db` passando (todos os arquivos). Nada em produção.

## App (agente B)

- `GroupMember.onDuty?: boolean` (ausente = true) em `src/lib/types.ts`; `MemberRow.on_duty: boolean` em
  `src/lib/groups/rows.ts`; `mergeRemote` mapeia; `fetchSnapshot` seleciona a coluna; `createGroupRemote` envia
  `p_on_duty`; novo wrapper `setMyOnDutyRemote(groupId, onDuty)`.
- Helper puro `isOnDuty(m: GroupMember)` e seletor `dutyMembersOfGroup(state, groupId)` em `src/lib/mock/selectors.ts`;
  use-os em todas as listas da regra (procure usos de `membersOfGroup`, `freeMembersForState`,
  `src/lib/schedule/transfers.ts`, seletores de extra/voluntários, `ReportView`, `scheduleOverview`, `MyCalendar`
  `missingPattern`, grupos do assistente). Testes Vitest para o filtro.
- Mock: `createGroup` aceita `onDuty`; ação `setMyOnDuty(groupId, onDuty)` (desligar desativa a escala ativa do
  usuário no grupo e remove os plantões futuros dele nesse grupo que não tenham troca/histórico; com teste) e o
  store expõe `setMyOnDuty(groupId, onDuty): Promise<ActionResult>` (remoto quando o grupo é real, aplicando também a
  parte local de escala/plantões).
- `setMemberRole` para `member` no mock também volta `onDuty` a true.
- Telas: `StepGroupSetup` (pergunta no modo criar), `useOnboarding` (`onDuty` no form, passa ao `createGroup`),
  `StepPermissions` (prop para esconder Google Agenda), `StepReady`/`OnboardingFooter`/`OnboardingView` (final "Grupo
  pronto"), `MembersList` (selo "Só gestão" + switch na própria linha, com `AlertDialog`/dialog existente para
  confirmar desligar), `MyScheduleView`/`GroupScheduleCard` (estado "Você só gerencia este grupo").
- Corrija também o texto do Google Agenda em `StepPermissions`, que hoje contradiz V-01/V-05: "Seus compromissos do
  Google aparecem só para você, para avisar quando baterem com um plantão. Ninguém do grupo vê."
- Reaproveite componentes existentes (`SelectableRow`, `SettingSwitchRow`, `StatusBadge`/badge, dialogs). Nada de
  componente novo se um parecido existir.
