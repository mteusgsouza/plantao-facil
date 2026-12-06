-- Fase 6: faltas/atestados de plantão e pedidos de folga reais, com decisão transacional do gerente.
-- Regras: E-01, E-02, P-07, V-06 (privacidade de falta/atestado), A-15.
--
-- Os plantões continuam NÃO sendo gravados (A-14): falta, atestado e folga reaproveitam `shift_overrides` (a linha é
-- criada por `lock_shift_overrides` quando falta). PRIVACIDADE: `shift_overrides` é legível por todos os membros do
-- grupo (a lotação precisa), então o status dela só distingue `absent` (falta OU atestado: para colegas é só
-- "ausente") e `day_off` (folga aprovada). O tipo verdadeiro (falta ou atestado) e a observação ficam em
-- `shift_absences`, cujo RLS só entrega a linha à própria pessoa e aos gerentes do grupo. `leave_requests` também só é
-- legível pela pessoa e pelos gerentes. Escrita só pelas RPCs `security definer` (search_path ''), sem execute para anon.
-- Sem upload de atestado (dado de saúde, LGPD): só o tipo e uma observação curta.

-- ---------------------------------------------------------------------------------------------
-- Status novos em shift_overrides (a migration anterior não é editada)
-- ---------------------------------------------------------------------------------------------

alter table public.shift_overrides drop constraint if exists shift_overrides_status_check;
alter table public.shift_overrides
  add constraint shift_overrides_status_check check (status in ('scheduled', 'swapped', 'absent', 'day_off'));

comment on column public.shift_overrides.status is
  'scheduled/swapped = plantão ativo; absent = falta ou atestado (o tipo só está em shift_absences, V-06); day_off = folga aprovada.';

-- ---------------------------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------------------------

-- Um registro por plantão: falta ou atestado de quem está com o plantão. Dado sensível: RLS só da pessoa e dos gerentes.
create table if not exists public.shift_absences (
  shift_id text primary key references public.shift_overrides (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('absence', 'medical_leave')),
  note text check (note is null or char_length(note) between 1 and 500),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists shift_absences_group_idx on public.shift_absences (group_id);
create index if not exists shift_absences_user_idx on public.shift_absences (user_id);

comment on table public.shift_absences is
  'Falta ou atestado de plantão (V-06). Só a própria pessoa e os gerentes do grupo leem; colegas veem apenas "ausente".';

create table if not exists public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  shift_ids text[] not null check (cardinality(shift_ids) between 1 and 31),
  reason text not null default 'other' check (reason in ('bank_hours', 'compensation', 'personal', 'other')),
  note text check (note is null or char_length(note) between 1 and 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  manager_note text check (manager_note is null or char_length(manager_note) between 1 and 500),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles (id) on delete set null
);

create index if not exists leave_requests_user_idx on public.leave_requests (user_id);
create index if not exists leave_requests_group_idx on public.leave_requests (group_id, status);

comment on table public.leave_requests is
  'Pedidos de folga do membro (E-01); a pessoa e os gerentes do grupo leem. Aprovar grava `day_off` nos plantões.';

-- ---------------------------------------------------------------------------------------------
-- RLS e privilégios
-- ---------------------------------------------------------------------------------------------

alter table public.shift_absences enable row level security;
alter table public.leave_requests enable row level security;

revoke all on public.shift_absences from anon, authenticated;
revoke all on public.leave_requests from anon, authenticated;
grant select on public.shift_absences to authenticated;
grant select on public.leave_requests to authenticated;

drop policy if exists "shift_absences: ler (a pessoa e os gerentes)" on public.shift_absences;
create policy "shift_absences: ler (a pessoa e os gerentes)" on public.shift_absences
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_group_manager(group_id));

drop policy if exists "leave_requests: ler (a pessoa e os gerentes)" on public.leave_requests;
create policy "leave_requests: ler (a pessoa e os gerentes)" on public.leave_requests
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_group_manager(group_id));

-- ---------------------------------------------------------------------------------------------
-- Sobreposição (P-05): falta/atestado continua bloqueando horário (como no app), folga não.
-- ---------------------------------------------------------------------------------------------

create or replace function public.user_shifts_between(p_user uuid, p_from timestamptz, p_to timestamptz)
returns table (id text, starts_at timestamptz, ends_at timestamptz)
language sql
stable
set search_path = ''
as $$
  select gen.id, gen.starts_at, gen.ends_at
    from (
      select 'sh_' || sp.id::text || '_' || to_char(st at time zone g.timezone, 'YYYYMMDDHH24') as id,
             st as starts_at,
             st + make_interval(secs => sp.duty_hours * 3600) as ends_at
        from public.schedule_patterns sp
        join public.groups g on g.id = sp.group_id
        cross join lateral public.pattern_starts(sp, p_from - interval '48 hours', p_to) st
       where sp.user_id = p_user and (sp.active or st < sp.ended_at)
    ) gen
   where gen.ends_at > p_from and gen.starts_at < p_to
     and not exists (select 1 from public.shift_overrides o where o.id = gen.id)
  union all
  select o.id, o.starts_at, o.ends_at
    from public.shift_overrides o
   where o.assigned_user_id = p_user and o.status in ('scheduled', 'swapped', 'absent')
     and o.starts_at < p_to and o.ends_at > p_from;
$$;

revoke execute on function public.user_shifts_between(uuid, timestamptz, timestamptz) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Helpers internos
-- ---------------------------------------------------------------------------------------------

-- Os pedidos de troca pendentes que envolvem esses plantões deixam de valer.
create or replace function public.expire_swaps_for_shifts(p_ids text[])
returns void
language sql
security definer
set search_path = ''
as $$
  update public.swap_requests r set status = 'expired', responded_at = now()
   where r.status = 'pending' and (r.requester_shift_id = any (p_ids) or r.offered_shift_ids && p_ids);
$$;

-- Observação opcional, sem espaços nas pontas; vazio vira nulo.
create or replace function public.clean_optional_note(p_note text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if char_length(v_note) > 500 then
    raise exception 'Observação muito longa (até 500 letras).' using errcode = 'P0001';
  end if;
  return v_note;
end;
$$;

-- Quem pode mexer no registro de falta/atestado do plantão: a pessoa que está com ele ou gerente do grupo.
-- Mesma mensagem para plantão inexistente e de grupo alheio (não revela nada).
create or replace function public.absence_check_access(p_uid uuid, p_shift public.shift_overrides)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role text;
begin
  select m.role into v_role
    from public.group_members m
   where m.group_id = p_shift.group_id and m.user_id = p_uid;
  if v_role is null then
    raise exception 'Plantão não encontrado.' using errcode = 'P0001';
  end if;
  if p_shift.assigned_user_id <> p_uid and v_role <> 'manager' then
    raise exception 'Esse plantão não é seu.' using errcode = 'P0001';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- RPCs: falta e atestado
-- ---------------------------------------------------------------------------------------------

-- 1. Registra (ou corrige) falta/atestado do plantão. Falta só depois que o plantão começa; atestado a qualquer momento.
create or replace function public.set_shift_absence(p_shift text, p_type text, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_note text;
  v_exists record;
  v_o public.shift_overrides;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  if p_type is null or p_type not in ('absence', 'medical_leave') then
    raise exception 'Escolha falta ou atestado.' using errcode = 'P0001';
  end if;
  v_note := public.clean_optional_note(p_note);
  perform public.expire_swap_requests();

  select * into v_exists from public.shift_state(p_shift);
  if not found then
    raise exception 'Plantão não encontrado.' using errcode = 'P0001';
  end if;
  -- trava (e cria, se faltar) a linha do plantão; a partir daqui só um registro por vez
  perform public.lock_shift_overrides(array[p_shift]);
  select * into v_o from public.shift_overrides o where o.id = p_shift;
  perform public.absence_check_access(v_uid, v_o);

  if v_o.status = 'day_off' then
    raise exception 'Esse plantão já é uma folga.' using errcode = 'P0001';
  end if;
  if v_o.status not in ('scheduled', 'swapped', 'absent') then
    raise exception 'Esse plantão não está ativo.' using errcode = 'P0001';
  end if;
  if p_type = 'absence' and v_o.starts_at > now() then
    raise exception 'Só dá para marcar falta depois que o plantão começa.' using errcode = 'P0001';
  end if;

  update public.shift_overrides o set status = 'absent', updated_at = now() where o.id = p_shift;
  insert into public.shift_absences (shift_id, group_id, user_id, type, note, created_by)
  values (p_shift, v_o.group_id, v_o.assigned_user_id, p_type, v_note, v_uid)
  on conflict (shift_id) do update
    set type = excluded.type, note = excluded.note, created_by = excluded.created_by, updated_at = now();
  perform public.expire_swaps_for_shifts(array[p_shift]);
end;
$$;

-- 2. Remove o registro: o plantão volta a `scheduled` (ou `swapped`, se já não é de quem o tinha de início).
create or replace function public.clear_shift_absence(p_shift text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_o public.shift_overrides;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  select * into v_o from public.shift_overrides o where o.id = p_shift for update;
  if not found then
    raise exception 'Plantão não encontrado.' using errcode = 'P0001';
  end if;
  perform public.absence_check_access(v_uid, v_o);
  if v_o.status <> 'absent' then
    raise exception 'Esse plantão não tem falta nem atestado.' using errcode = 'P0001';
  end if;

  delete from public.shift_absences a where a.shift_id = p_shift;
  update public.shift_overrides o
     set status = case when o.assigned_user_id = o.original_user_id then 'scheduled' else 'swapped' end,
         updated_at = now()
   where o.id = p_shift;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- RPCs: pedidos de folga
-- ---------------------------------------------------------------------------------------------

-- 3. O membro pede folga em um ou mais plantões (dele, do mesmo grupo, que ainda não começaram e sem pedido em aberto).
create or replace function public.request_leave(p_shifts text[], p_reason text, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_ids text[] := coalesce(p_shifts, '{}'::text[]);
  v_note text;
  v_id text;
  v_s record;
  v_group uuid;
  v_new uuid;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  if p_reason is null or p_reason not in ('bank_hours', 'compensation', 'personal', 'other') then
    raise exception 'Motivo inválido.' using errcode = 'P0001';
  end if;
  v_note := public.clean_optional_note(p_note);
  if cardinality(v_ids) = 0 then
    raise exception 'Marque pelo menos um plantão.' using errcode = 'P0001';
  end if;
  if cardinality(v_ids) > 31 or (select count(distinct x) from unnest(v_ids) x) <> cardinality(v_ids) then
    raise exception 'Plantões inválidos.' using errcode = 'P0001';
  end if;
  perform public.expire_swap_requests();

  foreach v_id in array v_ids loop
    select * into v_s from public.shift_state(v_id);
    if not found or not public.is_group_member(v_s.group_id) then
      raise exception 'Plantão não encontrado.' using errcode = 'P0001';
    end if;
    if v_s.assigned_user_id <> v_uid or v_s.status not in ('scheduled', 'swapped') then
      raise exception 'Esse plantão não é seu.' using errcode = 'P0001';
    end if;
    if v_group is not null and v_s.group_id <> v_group then
      raise exception 'Os plantões de um pedido precisam ser do mesmo grupo.' using errcode = 'P0001';
    end if;
    v_group := v_s.group_id;
    if v_s.starts_at <= now() then
      raise exception 'Esse plantão já começou.' using errcode = 'P0001';
    end if;
    if public.swap_has_pending(v_id) or exists (
      select 1 from public.swap_requests r where r.status = 'pending' and v_id = any (r.offered_shift_ids)
    ) then
      raise exception 'Um dos plantões tem um pedido de troca pendente.' using errcode = 'P0001';
    end if;
    if exists (select 1 from public.leave_requests l where l.status = 'pending' and v_id = any (l.shift_ids)) then
      raise exception 'Um dos plantões já está em outro pedido de folga.' using errcode = 'P0001';
    end if;
  end loop;

  insert into public.leave_requests (group_id, user_id, shift_ids, reason, note)
  values (v_group, v_uid, v_ids, p_reason, v_note)
  returning id into v_new;
  return v_new;
end;
$$;

-- 4. Quem pediu cancela o pedido pendente.
create or replace function public.cancel_leave(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_req public.leave_requests;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  select * into v_req from public.leave_requests l where l.id = p_id and l.user_id = v_uid for update;
  if not found then
    raise exception 'Pedido não encontrado.' using errcode = 'P0001';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'Pedido não está mais pendente.' using errcode = 'P0001';
  end if;
  update public.leave_requests l set status = 'cancelled', decided_at = now() where l.id = p_id;
end;
$$;

-- 5. O gerente decide. Aprovar é UMA transação: trava os plantões, revalida (dono, status, início), grava `day_off`
-- e expira os pedidos de troca pendentes que envolvam esses plantões. Se um plantão não vale mais, nada é gravado.
create or replace function public.decide_leave(p_id uuid, p_approve boolean, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_note text;
  v_req public.leave_requests;
  v_id text;
  v_s record;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  if p_approve is null then
    raise exception 'Decisão inválida.' using errcode = 'P0001';
  end if;
  v_note := public.clean_optional_note(p_note);
  perform public.expire_swap_requests();

  select * into v_req from public.leave_requests l where l.id = p_id for update;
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

  if not p_approve then
    update public.leave_requests l
       set status = 'rejected', manager_note = v_note, decided_at = now(), decided_by = v_uid
     where l.id = p_id;
    return;
  end if;

  perform public.lock_shift_overrides(v_req.shift_ids);
  foreach v_id in array v_req.shift_ids loop
    select * into v_s from public.shift_state(v_id);
    if not found or v_s.group_id <> v_req.group_id or v_s.assigned_user_id <> v_req.user_id
       or v_s.status not in ('scheduled', 'swapped') or v_s.starts_at <= now() then
      raise exception 'Um dos plantões já começou ou mudou de mãos. Recuse este pedido e peça um novo.'
        using errcode = 'P0001';
    end if;
  end loop;

  update public.shift_overrides o set status = 'day_off', updated_at = now() where o.id = any (v_req.shift_ids);
  perform public.expire_swaps_for_shifts(v_req.shift_ids);
  update public.leave_requests l
     set status = 'approved', manager_note = v_note, decided_at = now(), decided_by = v_uid
   where l.id = p_id;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Permissões de execução: helpers só para o dono da função; RPCs para authenticated (anon nunca)
-- ---------------------------------------------------------------------------------------------

revoke execute on function public.expire_swaps_for_shifts(text[]) from public, anon, authenticated;
revoke execute on function public.clean_optional_note(text) from public, anon, authenticated;
revoke execute on function public.absence_check_access(uuid, public.shift_overrides) from public, anon, authenticated;

revoke execute on function public.set_shift_absence(text, text, text) from public, anon;
revoke execute on function public.clear_shift_absence(text) from public, anon;
revoke execute on function public.request_leave(text[], text, text) from public, anon;
revoke execute on function public.cancel_leave(uuid) from public, anon;
revoke execute on function public.decide_leave(uuid, boolean, text) from public, anon;

grant execute on function public.set_shift_absence(text, text, text) to authenticated;
grant execute on function public.clear_shift_absence(text) to authenticated;
grant execute on function public.request_leave(text[], text, text) to authenticated;
grant execute on function public.cancel_leave(uuid) to authenticated;
grant execute on function public.decide_leave(uuid, boolean, text) to authenticated;
