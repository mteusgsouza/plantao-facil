-- Fase 2: grupos, membros, papéis e pedidos de entrada (convite por código), com RLS.
-- Regras: G-04 (pedido de entrada com escala), G-07 (criador vira gerente), G-08, A-07..A-09.
-- Escalas/plantões/trocas continuam no mock local até a Fase 3. Escrita só pelas RPCs (security definer).

-- ---------------------------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------------------------

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  color text not null default 'teal' check (color in ('teal', 'rose', 'violet', 'sky', 'lime', 'orange')),
  -- Gerado no servidor (create_group). Formato XXX-0000.
  invite_code text not null unique check (invite_code ~ '^[A-Z]{1,3}-[0-9]{4}$'),
  timezone text not null default 'America/Sao_Paulo',
  day_start time not null default '07:00',
  night_start time not null default '19:00',
  min_staff_day int not null default 1 check (min_staff_day >= 0 and min_staff_day <= 99),
  min_staff_night int not null default 1 check (min_staff_night >= 0 and min_staff_night <= 99),
  min_rest_hours int not null default 0 check (min_rest_hours between 0 and 72),
  min_change_notice_hours int not null default 48 check (min_change_notice_hours between 0 and 720),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.groups is 'Grupo de plantão (equipe) do Meu Plantão.';

drop trigger if exists groups_touch_updated_at on public.groups;
create trigger groups_touch_updated_at
  before update on public.groups
  for each row execute function public.touch_updated_at();

-- Só membros ativos. Pedido pendente fica em group_join_requests.
create table if not exists public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('member', 'manager')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create index if not exists group_members_user_id_idx on public.group_members (user_id);

comment on table public.group_members is 'Membros ativos de cada grupo, com papel (member/manager).';

create table if not exists public.group_join_requests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Escala desejada (PatternDraft), aplicada pelo próprio usuário quando o pedido é aprovado.
  pattern jsonb not null check (jsonb_typeof(pattern) = 'object' and pg_column_size(pattern) < 4096),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  -- Motivo da recusa.
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles (id) on delete set null
);

create index if not exists group_join_requests_user_id_idx on public.group_join_requests (user_id);
create index if not exists group_join_requests_group_id_idx on public.group_join_requests (group_id);
create unique index if not exists group_join_requests_one_pending_idx
  on public.group_join_requests (group_id, user_id) where status = 'pending';

comment on table public.group_join_requests is 'Pedidos de entrada em grupo (G-04), com a escala desejada em jsonb.';

-- ---------------------------------------------------------------------------------------------
-- Helpers (security definer: leem group_members sem passar pelo RLS, evitando recursão)
-- ---------------------------------------------------------------------------------------------

create or replace function public.is_group_member(p_group uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group and gm.user_id = (select auth.uid())
  );
$$;

create or replace function public.is_group_manager(p_group uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group and gm.user_id = (select auth.uid()) and gm.role = 'manager'
  );
$$;

-- Remove espaços e põe em maiúsculas: " mov-0123 " vira "MOV-0123".
create or replace function public.normalize_invite_code(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select upper(regexp_replace(p, '\s', '', 'g'));
$$;

-- Gera um código XXX-0000 único. Iniciais: palavras com mais de 2 letras, sem acento, até 3 (padrão GRP).
-- Uso interno (create_group): ninguém além do dono da função executa.
create or replace function public.generate_invite_code(p_name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clean text;
  v_prefix text;
  v_code text;
  v_try int := 0;
begin
  v_clean := upper(translate(
    coalesce(p_name, ''),
    'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ',
    'aaaaaeeeeiiiiooooouuuucnAAAAAEEEEIIIIOOOOOUUUUCN'
  ));
  v_clean := regexp_replace(v_clean, '[^A-Z]+', ' ', 'g');

  select coalesce(string_agg(w.initial, '' order by w.ord), '')
    into v_prefix
  from (
    select left(word, 1) as initial, ord
    from regexp_split_to_table(btrim(v_clean), ' ') with ordinality as t(word, ord)
    where char_length(word) > 2
    order by ord
    limit 3
  ) w;

  if v_prefix = '' then
    v_prefix := 'GRP';
  end if;

  loop
    v_try := v_try + 1;
    v_code := v_prefix || '-' || lpad(floor(random() * 10000)::int::text, 4, '0');
    exit when not exists (select 1 from public.groups g where g.invite_code = v_code);
    if v_try >= 100 then
      raise exception 'Não foi possível gerar o código do grupo. Tente de novo.' using errcode = 'P0001';
    end if;
  end loop;

  return v_code;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- RLS e privilégios
-- ---------------------------------------------------------------------------------------------

alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_join_requests enable row level security;

revoke all on public.groups from anon;
revoke all on public.group_members from anon;
revoke all on public.group_join_requests from anon;

-- authenticated: só leitura direta (o RLS filtra); escrita só pelas RPCs, exceto update de colunas em groups.
revoke all on public.groups from authenticated;
revoke all on public.group_members from authenticated;
revoke all on public.group_join_requests from authenticated;
grant select on public.groups to authenticated;
grant select on public.group_members to authenticated;
grant select on public.group_join_requests to authenticated;
grant update (name, color, day_start, night_start, min_staff_day, min_staff_night, min_rest_hours,
              min_change_notice_hours)
  on public.groups to authenticated;

drop policy if exists "groups: ler os meus" on public.groups;
create policy "groups: ler os meus" on public.groups
  for select to authenticated
  using (
    public.is_group_member(id)
    or exists (
      select 1 from public.group_join_requests r
      where r.group_id = groups.id and r.user_id = (select auth.uid())
    )
  );

drop policy if exists "groups: gerente edita" on public.groups;
create policy "groups: gerente edita" on public.groups
  for update to authenticated
  using (public.is_group_manager(id))
  with check (public.is_group_manager(id));

drop policy if exists "group_members: ler do meu grupo" on public.group_members;
create policy "group_members: ler do meu grupo" on public.group_members
  for select to authenticated
  using (public.is_group_member(group_id));

drop policy if exists "group_join_requests: ler" on public.group_join_requests;
create policy "group_join_requests: ler" on public.group_join_requests
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_group_manager(group_id));

-- ---------------------------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------------------------

-- 1. Cria o grupo e põe o criador como gerente (G-07).
create or replace function public.create_group(
  p_name text,
  p_day_start time,
  p_night_start time,
  p_min_staff_day int,
  p_min_staff_night int,
  p_color text default 'teal'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 80 then
    raise exception 'Informe o nome do grupo (até 80 letras).' using errcode = 'P0001';
  end if;

  insert into public.groups (name, color, invite_code, day_start, night_start, min_staff_day, min_staff_night,
                             created_by)
  values (btrim(p_name), coalesce(p_color, 'teal'), public.generate_invite_code(p_name), p_day_start,
          p_night_start, p_min_staff_day, p_min_staff_night, v_uid)
  returning id into v_id;

  insert into public.group_members (group_id, user_id, role) values (v_id, v_uid, 'manager');
  return v_id;
end;
$$;

-- 2. Busca o grupo pelo código (0 ou 1 linha).
create or replace function public.find_group_by_invite(p_code text)
returns table (
  id uuid, name text, color text, day_start time, night_start time, timezone text,
  member_count int, manager_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  return query
    select g.id, g.name, g.color, g.day_start, g.night_start, g.timezone,
      (select count(*)::int from public.group_members m where m.group_id = g.id),
      (select p.full_name
         from public.group_members gm
         join public.profiles p on p.id = gm.user_id
        where gm.group_id = g.id and gm.role = 'manager'
        order by gm.joined_at, gm.user_id
        limit 1)
    from public.groups g
    where g.invite_code = public.normalize_invite_code(p_code);
end;
$$;

-- 3. Pede para entrar no grupo, levando a escala desejada.
create or replace function public.request_join(p_code text, p_pattern jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_group uuid;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  if p_pattern is null or jsonb_typeof(p_pattern) <> 'object' or pg_column_size(p_pattern) >= 4096 then
    raise exception 'Escala inválida.' using errcode = 'P0001';
  end if;

  select g.id into v_group from public.groups g where g.invite_code = public.normalize_invite_code(p_code);
  if v_group is null then
    raise exception 'Nenhum grupo com esse código.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.group_members m where m.group_id = v_group and m.user_id = v_uid) then
    raise exception 'Você já participa deste grupo.' using errcode = 'P0001';
  end if;

  update public.group_join_requests
     set status = 'cancelled', decided_at = now()
   where group_id = v_group and user_id = v_uid and status = 'pending';

  insert into public.group_join_requests (group_id, user_id, pattern)
  values (v_group, v_uid, p_pattern)
  returning id into v_id;
  return v_id;
end;
$$;

-- 4. O dono cancela o próprio pedido pendente.
create or replace function public.cancel_join_request(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_req public.group_join_requests;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;

  select * into v_req from public.group_join_requests r where r.id = p_id and r.user_id = v_uid for update;
  if not found then
    raise exception 'Pedido não encontrado.' using errcode = 'P0001';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'Pedido não está mais pendente.' using errcode = 'P0001';
  end if;

  update public.group_join_requests set status = 'cancelled', decided_at = now() where id = p_id;
end;
$$;

-- 5. Gerente aprova ou recusa o pedido.
create or replace function public.decide_join_request(p_id uuid, p_approve boolean, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_req public.group_join_requests;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  if p_approve is null then
    raise exception 'Decisão inválida.' using errcode = 'P0001';
  end if;
  if char_length(p_note) > 500 then
    raise exception 'Motivo muito longo (até 500 letras).' using errcode = 'P0001';
  end if;

  select * into v_req from public.group_join_requests r where r.id = p_id for update;
  -- Mesma mensagem para "não existe" e "não é gerente": não revela pedidos de outros grupos.
  if not found or not exists (
    select 1 from public.group_members m
    where m.group_id = v_req.group_id and m.user_id = v_uid and m.role = 'manager'
  ) then
    raise exception 'Pedido não encontrado.' using errcode = 'P0001';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'Pedido não está mais pendente.' using errcode = 'P0001';
  end if;

  if p_approve then
    update public.group_join_requests
       set status = 'approved', decided_at = now(), decided_by = v_uid
     where id = p_id;
    insert into public.group_members (group_id, user_id, role)
    values (v_req.group_id, v_req.user_id, 'member')
    on conflict do nothing;
  else
    update public.group_join_requests
       set status = 'rejected', note = nullif(btrim(p_note), ''), decided_at = now(), decided_by = v_uid
     where id = p_id;
  end if;
end;
$$;

-- 6. Gerente muda o papel de um membro (nunca deixa o grupo sem gerente).
create or replace function public.set_member_role(p_group uuid, p_user uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_current text;
  v_managers int;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  if p_role is null or p_role not in ('member', 'manager') then
    raise exception 'Papel inválido.' using errcode = 'P0001';
  end if;

  -- Trava as linhas de gerente do grupo: duas trocas simultâneas não zeram os gerentes.
  perform 1 from public.group_members m where m.group_id = p_group and m.role = 'manager' for update;

  if not exists (
    select 1 from public.group_members m
    where m.group_id = p_group and m.user_id = v_uid and m.role = 'manager'
  ) then
    raise exception 'Apenas gerentes podem mudar papéis.' using errcode = 'P0001';
  end if;

  select m.role into v_current from public.group_members m where m.group_id = p_group and m.user_id = p_user;
  if v_current is null then
    raise exception 'Essa pessoa não é membro do grupo.' using errcode = 'P0001';
  end if;

  if v_current = 'manager' and p_role = 'member' then
    select count(*) into v_managers from public.group_members m where m.group_id = p_group and m.role = 'manager';
    if v_managers <= 1 then
      raise exception 'O grupo precisa de pelo menos um gerente.' using errcode = 'P0001';
    end if;
  end if;

  update public.group_members set role = p_role where group_id = p_group and user_id = p_user;
end;
$$;

-- 7. Nome e foto (só isso) de quem eu preciso enxergar. Inclui a mim.
create or replace function public.group_people()
returns table (id uuid, full_name text, avatar_url text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  return query
    select p.id, p.full_name, p.avatar_url
    from public.profiles p
    where p.id = v_uid
      -- divide algum grupo ativo comigo
      or p.id in (
        select o.user_id from public.group_members o
        where o.group_id in (select m.group_id from public.group_members m where m.user_id = v_uid)
      )
      -- pediu para entrar em grupo que eu gerencio (qualquer status)
      or p.id in (
        select r.user_id from public.group_join_requests r
        where r.group_id in (
          select m.group_id from public.group_members m where m.user_id = v_uid and m.role = 'manager'
        )
      )
      -- gerentes dos grupos em que eu tenho pedido
      or p.id in (
        select gm.user_id from public.group_members gm
        where gm.role = 'manager'
          and gm.group_id in (select r.group_id from public.group_join_requests r where r.user_id = v_uid)
      );
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Permissões de execução: novas funções têm EXECUTE para PUBLIC (e o Supabase concede a anon por padrão).
-- ---------------------------------------------------------------------------------------------

revoke execute on function public.is_group_member(uuid) from public, anon;
revoke execute on function public.is_group_manager(uuid) from public, anon;
revoke execute on function public.normalize_invite_code(text) from public, anon;
revoke execute on function public.generate_invite_code(text) from public, anon, authenticated;
revoke execute on function public.create_group(text, time, time, int, int, text) from public, anon;
revoke execute on function public.find_group_by_invite(text) from public, anon;
revoke execute on function public.request_join(text, jsonb) from public, anon;
revoke execute on function public.cancel_join_request(uuid) from public, anon;
revoke execute on function public.decide_join_request(uuid, boolean, text) from public, anon;
revoke execute on function public.set_member_role(uuid, uuid, text) from public, anon;
revoke execute on function public.group_people() from public, anon;

grant execute on function public.is_group_member(uuid) to authenticated;
grant execute on function public.is_group_manager(uuid) to authenticated;
grant execute on function public.normalize_invite_code(text) to authenticated;
grant execute on function public.create_group(text, time, time, int, int, text) to authenticated;
grant execute on function public.find_group_by_invite(text) to authenticated;
grant execute on function public.request_join(text, jsonb) to authenticated;
grant execute on function public.cancel_join_request(uuid) to authenticated;
grant execute on function public.decide_join_request(uuid, boolean, text) to authenticated;
grant execute on function public.set_member_role(uuid, uuid, text) to authenticated;
grant execute on function public.group_people() to authenticated;
