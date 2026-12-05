# Fase 2 — Grupos no Supabase (contrato compartilhado)

Pasta `F:\apps\escala-agenda` (Windows; use o Bash tool / Git Bash). Leia `CLAUDE.md`, `AGENTS.md`, `docs/regras.md`
(G-04, G-07, G-08, A-07…A-09) e o README (seção Supabase) antes de começar.

## Escopo da fase

Grupos, membros, papéis e convites passam a ser **reais** (Supabase, com RLS). Escalas, plantões, trocas, pedidos de
folga/extra e notificações **continuam no mock local** (`src/lib/mock/`) até a Fase 3. Convivência:

- O store do mock continua sendo a fonte da UI. Um **snapshot remoto** (grupos, membros, perfis visíveis e pedidos de
  entrada) é buscado do Supabase e **mesclado** no estado do mock por uma função pura (`mergeRemote`).
- Grupo remoto = `Group.remote === true`. Ações em grupo remoto chamam o Supabase e depois recarregam o snapshot;
  em grupo do mock (dados de exemplo) seguem como hoje.
- O usuário logado (uuid do Auth) vira `CURRENT_USER_ID` (`'u1'`) dentro do estado do mock; os demais usuários
  remotos entram com o próprio uuid como id. A tradução ida/volta fica **só** em `src/lib/groups/`.
- O pedido de entrada (G-04) leva a escala desejada (`PatternDraft`) em `jsonb`. Aprovado, o **próprio** usuário
  aplica essa escala no seu mock local (gera os plantões) na próxima mesclagem. Limitação conhecida até a Fase 3:
  cada pessoa só vê os próprios plantões nos grupos reais.

## Banco (migration `supabase/migrations/20261202000000_groups.sql`)

Tudo com `set search_path = ''` nas funções e nomes qualificados (`public.`, `auth.`). Comentários em pt-BR.

### Tabelas

`public.groups`

- `id uuid pk default gen_random_uuid()`
- `name text not null` — check `char_length(btrim(name)) between 1 and 80`
- `color text not null default 'teal'` — check in (`teal`,`rose`,`violet`,`sky`,`lime`,`orange`)
- `invite_code text not null unique` — gerado no servidor; formato `^[A-Z]{1,3}-[0-9]{4}$`
- `timezone text not null default 'America/Sao_Paulo'`
- `day_start time not null default '07:00'`, `night_start time not null default '19:00'`
- `min_staff_day int not null default 1 check (>= 0 and <= 99)`, `min_staff_night` idem
- `min_rest_hours int not null default 0 check (between 0 and 72)`
- `min_change_notice_hours int not null default 48 check (between 0 and 720)`
- `created_by uuid references public.profiles(id) on delete set null`
- `created_at`, `updated_at timestamptz not null default now()` + trigger `public.touch_updated_at()` (já existe)

`public.group_members` (só membros **ativos**)

- `group_id uuid references public.groups(id) on delete cascade`, `user_id uuid references public.profiles(id) on delete cascade`
- `role text not null default 'member' check in ('member','manager')`
- `joined_at timestamptz not null default now()`; `primary key (group_id, user_id)`; índice em `user_id`

`public.group_join_requests`

- `id uuid pk default gen_random_uuid()`, `group_id` (fk cascade), `user_id` (fk profiles cascade)
- `pattern jsonb not null` — check `jsonb_typeof(pattern) = 'object' and pg_column_size(pattern) < 4096`
- `status text not null default 'pending' check in ('pending','approved','rejected','cancelled')`
- `note text` (motivo da recusa, ≤ 500 chars), `created_at`, `decided_at timestamptz`, `decided_by uuid` (fk profiles set null)
- índice único parcial `(group_id, user_id) where status = 'pending'`

### Helpers (security definer, `stable`, sem RLS recursivo)

- `public.is_group_member(p_group uuid) returns boolean` — `auth.uid()` está em `group_members` do grupo.
- `public.is_group_manager(p_group uuid) returns boolean` — idem com `role = 'manager'`.
- `public.normalize_invite_code(p text) returns text` (`immutable`) — remove espaços, maiúsculas.

### RLS (ligado nas 3 tabelas; `revoke all` de `anon`)

- `groups` select: `is_group_member(id)` **ou** existe pedido de entrada do próprio usuário nesse grupo.
  update: `is_group_manager(id)`; além disso **grant de update só nas colunas** `name, color, day_start, night_start,
min_staff_day, min_staff_night, min_rest_hours, min_change_notice_hours` (revogar update geral). Sem insert/delete
  direto (insert só pela RPC).
- `group_members` select: `is_group_member(group_id)`. Sem insert/update/delete direto.
- `group_join_requests` select: `user_id = auth.uid()` ou `is_group_manager(group_id)`. Sem escrita direta.
- `profiles`: **não** ampliar o RLS (e-mail e silêncio são privados). Nomes/fotos de colegas só pela RPC `group_people`.

### RPCs (security definer, `grant execute ... to authenticated`, `revoke ... from public, anon`)

Todas exigem `auth.uid()` não nulo (senão `raise exception`). Erros com mensagens curtas em pt-BR (`raise exception
'...' using errcode = 'P0001'`), que a UI mostra.

1. `create_group(p_name text, p_day_start time, p_night_start time, p_min_staff_day int, p_min_staff_night int, p_color text default 'teal') returns uuid`
   — gera `invite_code` = até 3 iniciais (palavras com > 2 letras, sem acento; padrão `GRP`) + `-` + 4 dígitos
   aleatórios, repetindo até ser único; insere o grupo (`created_by = auth.uid()`) e o criador como `manager` (G-07).
2. `find_group_by_invite(p_code text) returns table (id uuid, name text, color text, day_start time, night_start time, timezone text, member_count int, manager_name text)`
   — código normalizado; aceita também o código no fim de um link (a UI já extrai, mas o SQL só compara código).
   Devolve 0 ou 1 linha. `manager_name` = `full_name` de um gerente (o mais antigo).
3. `request_join(p_code text, p_pattern jsonb) returns uuid` — acha o grupo pelo código (senão erro "Nenhum grupo com
   esse código."); se já é membro, erro "Você já participa deste grupo."; cancela pedido pendente anterior do mesmo
   usuário/grupo; insere o pedido `pending`.
4. `cancel_join_request(p_id uuid) returns void` — só o dono, só `pending` → `cancelled`.
5. `decide_join_request(p_id uuid, p_approve boolean, p_note text default null) returns void` — só gerente do grupo;
   só `pending` (senão erro "Pedido não está mais pendente."). Aprovar: `approved` + insere `group_members(member)`
   (`on conflict do nothing`). Recusar: `rejected` + `note`. Grava `decided_at`, `decided_by`.
6. `set_member_role(p_group uuid, p_user uuid, p_role text) returns void` — só gerente; alvo precisa ser membro;
   recusa deixar o grupo sem gerente ("O grupo precisa de pelo menos um gerente.").
7. `group_people() returns table (id uuid, full_name text, avatar_url text)` — perfis (só essas 3 colunas) de: quem
   divide algum grupo ativo comigo; quem pediu para entrar em grupo que eu gerencio (qualquer status); gerentes dos
   grupos em que eu tenho pedido. Inclui a mim.

### Testes pgTAP (`supabase/tests/database/groups_rls.test.sql`)

No mínimo: criar grupo vira gerente e gera código no formato; não membro não vê grupo/membros; `find_group_by_invite`
acha com caixa/espaços diferentes e não acha código errado; pedido de entrada visível ao dono e ao gerente, invisível a
terceiro; membro comum não decide pedido; aprovar cria membro ativo; recusar não cria; pedido duplicado cancela o
anterior; membro não muda papel; último gerente não se rebaixa; membro não faz `update` em `groups`; gerente não muda
`invite_code`/`created_by` (column grant); `group_people` não devolve estranho; `anon` não executa as RPCs.

## Contrato TypeScript (`src/lib/groups/`)

```ts
// rows.ts — linhas como chegam do Supabase
export interface GroupRow {
  id: string;
  name: string;
  color: string;
  invite_code: string;
  timezone: string;
  day_start: string;
  night_start: string;
  min_staff_day: number;
  min_staff_night: number;
  min_rest_hours: number;
  min_change_notice_hours: number;
}
export interface MemberRow {
  group_id: string;
  user_id: string;
  role: 'member' | 'manager';
}
export interface JoinRequestRow {
  id: string;
  group_id: string;
  user_id: string;
  pattern: PatternDraft;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  note: string | null;
  created_at: string;
  decided_at: string | null;
  decided_by: string | null;
}
export interface PersonRow {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
}
export interface RemoteSnapshot {
  groups: GroupRow[];
  members: MemberRow[];
  joinRequests: JoinRequestRow[];
  people: PersonRow[];
}
export interface InviteMatch {
  id: string;
  name: string;
  color: string;
  dayStart: string;
  nightStart: string;
  timezone: string;
  memberCount: number;
  managerName: string | null;
}
```

- `Group` (em `src/lib/types.ts`) ganha `remote?: boolean`.
- `merge.ts` — `mergeRemote(state: MockState, snap: RemoteSnapshot, authUserId: string): MockState` (pura):
  remove do estado tudo que veio da mesclagem anterior (grupos `remote`, seus `members` e `patternRequests`
  `kind: 'join'`) e põe o snapshot novo: grupos (`remote: true`, `HH:mm` a partir de `time`), membros ativos,
  **membro `pending`** para cada pedido `pending` (G-04, mantém a UI atual), `patternRequests` `kind: 'join'` com o
  id do pedido, e `users` (upsert por id; nome vazio → "Sem nome"; e-mail vazio). `authUserId` → `CURRENT_USER_ID` em
  todo lugar. Pedido **aprovado do próprio usuário** sem padrão local com id `jr-<requestId>` → aplica
  `createPattern(state, 'jr-' + id, { ...pattern, userId: CURRENT_USER_ID, groupId })` (idempotente). Grupos/
  membros do mock (sem `remote`) ficam intocados. Mesmo snapshot duas vezes = mesmo resultado.
- `ids.ts` — `toLocalUserId(id, authUserId)` / `toRemoteUserId(id, authUserId)`.
- `api.ts` — wrappers finos (sem lógica) sobre `supabaseBrowser()`: `fetchSnapshot()`, `findGroupByInviteRemote(code)`,
  `createGroupRemote(input)`, `requestJoinRemote(code, pattern)`, `cancelJoinRemote(id)`, `decideJoinRemote(id,
approve, note?)`, `setMemberRoleRemote(groupId, userId, role)`, `updateGroupRemote(groupId, patch)`. Todos devolvem
  `Promise<{ ok: true; data } | { ok: false; error: string }>` com a mensagem do Postgres. `fetchSnapshot` faz 4
  chamadas em paralelo (3 selects + `rpc('group_people')`).
