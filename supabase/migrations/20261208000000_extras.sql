-- Fase 7: plantão extra e ofertas de extra reais, com aceite transacional (as vagas nunca estouram).
-- Regras: E-01, E-02, E-04, P-05, V-01, V-04, V-07, D-02, A-16.
--
-- Diferente dos plantões de regra (A-14), o extra NÃO vem de regra: ele é gravado. `extra_shifts` é o turno aberto pelo
-- gerente (data, turno, nº de vagas; horários calculados AQUI pelo horário do grupo no fuso do grupo) e
-- `extra_assignments` é um convite por pessoa (pending/accepted/declined). O plantão extra aceito entra na
-- sobreposição (P-05) por `user_shifts_between` (redefinida abaixo) e aparece no calendário da pessoa, na escala do
-- grupo e na lotação (o app mescla, A-16). Extra não é trocável, nem recebe falta/folga (só o plantão de regra).
-- Privacidade: os membros leem o extra e QUEM ACEITOU (a escala do grupo mostra); quem foi convidado e quem recusou só
-- o gerente e a própria pessoa veem. Compromisso pessoal nunca entra aqui (V-01/V-04). `extra_offers` (oferta do membro)
-- só a pessoa e os gerentes leem. Escrita só pelas RPCs `security definer` (search_path ''), sem execute para anon.
-- Notificações ficam para a Fase 8.

-- ---------------------------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------------------------

create table if not exists public.extra_shifts (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  date date not null,
  period text not null check (period in ('day', 'night')),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  slots int not null check (slots between 1 and 10),
  note text check (note is null or char_length(note) between 1 and 500),
  -- open = ainda há vaga; filled = vagas preenchidas; cancelled = o gerente cancelou.
  status text not null default 'open' check (status in ('open', 'filled', 'cancelled')),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists extra_shifts_group_idx on public.extra_shifts (group_id, ends_at);

comment on table public.extra_shifts is
  'Plantão extra aberto pelo gerente (E-02): dia, turno e vagas; horários calculados no servidor. Os membros do grupo leem.';

create trigger extra_shifts_touch_updated_at
  before update on public.extra_shifts
  for each row execute function public.touch_updated_at();

-- Um convite por pessoa. Só existe linha para quem foi convidado (ou para quem teve a oferta aprovada).
create table if not exists public.extra_assignments (
  extra_id uuid not null references public.extra_shifts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Denormalizado para o RLS não precisar juntar com o extra.
  group_id uuid not null references public.groups (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  primary key (extra_id, user_id)
);

create index if not exists extra_assignments_user_idx on public.extra_assignments (user_id, status);
create index if not exists extra_assignments_group_idx on public.extra_assignments (group_id);

comment on table public.extra_assignments is
  'Convite e resposta de cada pessoa a um extra. Colegas só veem quem aceitou; convidados e recusas são do gerente e da própria pessoa.';

-- Oferta espontânea de extra do membro (E-01): turnos oferecidos; o gerente aprova ou recusa.
create table if not exists public.extra_offers (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- [{ "date": "2026-12-10", "period": "day" }, ...]
  slots jsonb not null check (jsonb_typeof(slots) = 'array' and jsonb_array_length(slots) between 1 and 62),
  note text check (note is null or char_length(note) between 1 and 500),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'partially_approved', 'rejected', 'cancelled')),
  approved_slots jsonb check (approved_slots is null or jsonb_typeof(approved_slots) = 'array'),
  manager_note text check (manager_note is null or char_length(manager_note) between 1 and 500),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles (id) on delete set null
);

create index if not exists extra_offers_user_idx on public.extra_offers (user_id);
create index if not exists extra_offers_group_idx on public.extra_offers (group_id, status);

comment on table public.extra_offers is
  'Ofertas de extra do membro (E-01); a pessoa e os gerentes do grupo leem. Aprovar cria o plantão extra da pessoa.';

-- ---------------------------------------------------------------------------------------------
-- RLS e privilégios
-- ---------------------------------------------------------------------------------------------

alter table public.extra_shifts enable row level security;
alter table public.extra_assignments enable row level security;
alter table public.extra_offers enable row level security;

revoke all on public.extra_shifts from anon, authenticated;
revoke all on public.extra_assignments from anon, authenticated;
revoke all on public.extra_offers from anon, authenticated;
grant select on public.extra_shifts to authenticated;
grant select on public.extra_assignments to authenticated;
grant select on public.extra_offers to authenticated;

drop policy if exists "extra_shifts: ler do meu grupo" on public.extra_shifts;
create policy "extra_shifts: ler do meu grupo" on public.extra_shifts
  for select to authenticated
  using (public.is_group_member(group_id));

drop policy if exists "extra_assignments: ler" on public.extra_assignments;
create policy "extra_assignments: ler" on public.extra_assignments
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_group_manager(group_id)
    or (status = 'accepted' and public.is_group_member(group_id))
  );

drop policy if exists "extra_offers: ler (a pessoa e os gerentes)" on public.extra_offers;
create policy "extra_offers: ler (a pessoa e os gerentes)" on public.extra_offers
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_group_manager(group_id));

-- ---------------------------------------------------------------------------------------------
-- Sobreposição (P-05): o extra aceito conta, em qualquer grupo (a migration anterior não é editada)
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
     and o.starts_at < p_to and o.ends_at > p_from
  union all
  select 'rx_' || e.id::text || '_' || a.user_id::text, e.starts_at, e.ends_at
    from public.extra_assignments a
    join public.extra_shifts e on e.id = a.extra_id
   where a.user_id = p_user and a.status = 'accepted' and e.status <> 'cancelled'
     and e.starts_at < p_to and e.ends_at > p_from;
$$;

revoke execute on function public.user_shifts_between(uuid, timestamptz, timestamptz) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Helpers internos
-- ---------------------------------------------------------------------------------------------

-- Início e fim do turno `p_period` do dia `p_date`, pelos horários do grupo no fuso do grupo (porte de `shiftRange`).
create or replace function public.extra_slot_range(p_group uuid, p_date date, p_period text)
returns table (starts_at timestamptz, ends_at timestamptz)
language plpgsql
stable
set search_path = ''
as $$
declare
  g public.groups;
  v_day int;
  v_night int;
  v_len int;
  v_start timestamptz;
begin
  select * into g from public.groups x where x.id = p_group;
  if not found or p_date is null or p_period is null or p_period not in ('day', 'night') then
    return;
  end if;
  v_day := extract(hour from g.day_start)::int * 60 + extract(minute from g.day_start)::int;
  v_night := extract(hour from g.night_start)::int * 60 + extract(minute from g.night_start)::int;
  v_len := (((v_night - v_day) % 1440) + 1440) % 1440;
  if v_len = 0 then
    v_len := 720;
  end if;
  if p_period = 'day' then
    v_start := (p_date + g.day_start) at time zone g.timezone;
    return query select v_start, v_start + make_interval(mins => v_len);
  else
    v_start := (p_date + g.night_start) at time zone g.timezone;
    return query select v_start, v_start + make_interval(mins => 1440 - v_len);
  end if;
end;
$$;

-- Lê a lista de turnos `[{ "date": "yyyy-mm-dd", "period": "day"|"night" }]` (sem repetidos, até p_max).
create or replace function public.extra_parse_slots(p_slots jsonb, p_max int)
returns table (slot_date date, slot_period text)
language plpgsql
stable
set search_path = ''
as $$
declare
  v_e jsonb;
  v_date date;
  v_seen text[] := '{}';
  v_key text;
begin
  if p_slots is null or jsonb_typeof(p_slots) <> 'array' or jsonb_array_length(p_slots) > p_max then
    raise exception 'Turnos inválidos.' using errcode = 'P0001';
  end if;
  for v_e in select x from jsonb_array_elements(p_slots) x loop
    if jsonb_typeof(v_e) <> 'object' or coalesce(v_e ->> 'period', '') not in ('day', 'night')
       or coalesce(v_e ->> 'date', '') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
      raise exception 'Turnos inválidos.' using errcode = 'P0001';
    end if;
    begin
      v_date := (v_e ->> 'date')::date;
    exception when others then
      raise exception 'Turnos inválidos.' using errcode = 'P0001';
    end;
    v_key := v_date::text || '_' || (v_e ->> 'period');
    if v_key = any (v_seen) then
      raise exception 'Turnos inválidos.' using errcode = 'P0001';
    end if;
    v_seen := v_seen || v_key;
    slot_date := v_date;
    slot_period := v_e ->> 'period';
    return next;
  end loop;
end;
$$;

-- Serializa as conferências de sobreposição de uma pessoa (dois aceites/aprovações simultâneos não furam P-05).
create or replace function public.extra_lock_user(p_user uuid)
returns void
language sql
set search_path = ''
as $$
  select pg_advisory_xact_lock(hashtextextended('extra:' || p_user::text, 0));
$$;

-- Recalcula open/filled a partir dos aceites (cancelado continua cancelado).
create or replace function public.extra_refresh_status(p_extra uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.extra_shifts e
     set status = case
           when (select count(*) from public.extra_assignments a where a.extra_id = e.id and a.status = 'accepted') >= e.slots
             then 'filled'
           else 'open'
         end
   where e.id = p_extra and e.status <> 'cancelled';
$$;

-- ---------------------------------------------------------------------------------------------
-- RPCs: extra do gerente
-- ---------------------------------------------------------------------------------------------

-- 1. O gerente abre o extra de um dia/turno e convida pessoas escolhidas (quem faz plantão no grupo).
create or replace function public.create_extra(
  p_group uuid, p_date date, p_period text, p_slots int, p_invited uuid[], p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_note text;
  v_ids uuid[];
  v_range record;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  if not public.is_group_manager(p_group) then
    raise exception 'Só o gerente do grupo pode fazer isso.' using errcode = 'P0001';
  end if;
  if p_date is null or p_period is null or p_period not in ('day', 'night') then
    raise exception 'Escolha o dia e o turno.' using errcode = 'P0001';
  end if;
  if p_slots is null or p_slots not between 1 and 10 then
    raise exception 'Escolha de 1 a 10 vagas.' using errcode = 'P0001';
  end if;
  v_note := public.clean_optional_note(p_note);
  v_ids := array(select distinct x from unnest(coalesce(p_invited, '{}'::uuid[])) x where x is not null);
  if cardinality(v_ids) = 0 then
    raise exception 'Escolha pelo menos uma pessoa para convidar.' using errcode = 'P0001';
  end if;
  if cardinality(v_ids) > 200 then
    raise exception 'Convites demais de uma vez.' using errcode = 'P0001';
  end if;

  select * into v_range from public.extra_slot_range(p_group, p_date, p_period);
  if v_range.starts_at <= now() then
    raise exception 'Esse turno já começou.' using errcode = 'P0001';
  end if;
  if (
    select count(*) from public.group_members m
    where m.group_id = p_group and m.user_id = any (v_ids) and m.on_duty
  ) <> cardinality(v_ids) then
    raise exception 'Uma das pessoas não faz plantão neste grupo.' using errcode = 'P0001';
  end if;

  insert into public.extra_shifts (group_id, date, period, starts_at, ends_at, slots, note, created_by)
  values (p_group, p_date, p_period, v_range.starts_at, v_range.ends_at, p_slots, v_note, v_uid)
  returning id into v_id;
  insert into public.extra_assignments (extra_id, user_id, group_id)
  select v_id, x, p_group from unnest(v_ids) x;
  return v_id;
end;
$$;

-- 2. O convidado aceita ou recusa. Aceitar é UMA transação: trava o extra, confere convite, vaga, início e a
-- sobreposição com qualquer plantão da pessoa em qualquer grupo (P-05). Emenda (D-*) só avisa na tela.
create or replace function public.respond_extra(p_extra uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_ex public.extra_shifts;
  v_a public.extra_assignments;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  if p_accept is null then
    raise exception 'Resposta inválida.' using errcode = 'P0001';
  end if;

  select * into v_ex from public.extra_shifts e where e.id = p_extra for update;
  -- Mesma mensagem para "não existe" e "não é do meu grupo".
  if not found or not exists (
    select 1 from public.group_members m where m.group_id = v_ex.group_id and m.user_id = v_uid
  ) then
    raise exception 'Extra não encontrado.' using errcode = 'P0001';
  end if;
  select * into v_a from public.extra_assignments a where a.extra_id = p_extra and a.user_id = v_uid for update;
  if not found then
    raise exception 'Você não foi convidado para este extra.' using errcode = 'P0001';
  end if;
  if v_ex.status = 'cancelled' then
    raise exception 'Esse extra foi cancelado.' using errcode = 'P0001';
  end if;
  if v_ex.starts_at <= now() then
    raise exception 'Esse turno já começou.' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from public.group_members m where m.group_id = v_ex.group_id and m.user_id = v_uid and m.on_duty
  ) then
    raise exception 'Você não faz plantão neste grupo.' using errcode = 'P0001';
  end if;

  if p_accept then
    if v_a.status = 'accepted' then
      return;
    end if;
    perform public.extra_lock_user(v_uid);
    if (select count(*) from public.extra_assignments a where a.extra_id = p_extra and a.status = 'accepted')
       >= v_ex.slots then
      raise exception 'As vagas desse extra já foram preenchidas.' using errcode = 'P0001';
    end if;
    if public.has_shift_overlap(v_uid, v_ex.starts_at, v_ex.ends_at, '{}'::text[]) then
      raise exception 'Você já tem plantão nesse horário.' using errcode = 'P0001';
    end if;
  end if;

  update public.extra_assignments a
     set status = case when p_accept then 'accepted' else 'declined' end, responded_at = now()
   where a.extra_id = p_extra and a.user_id = v_uid;
  perform public.extra_refresh_status(p_extra);
end;
$$;

-- 3. O gerente cancela o extra aberto (ainda com vaga e antes do início). Quem já tinha aceitado deixa de ter o plantão.
create or replace function public.cancel_extra(p_extra uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_ex public.extra_shifts;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  select * into v_ex from public.extra_shifts e where e.id = p_extra for update;
  -- Mesma mensagem para "não existe" e "não é gerente": não revela extras de outros grupos.
  if not found or not exists (
    select 1 from public.group_members m
    where m.group_id = v_ex.group_id and m.user_id = v_uid and m.role = 'manager'
  ) then
    raise exception 'Extra não encontrado.' using errcode = 'P0001';
  end if;
  if v_ex.status = 'cancelled' then
    raise exception 'Esse extra já foi cancelado.' using errcode = 'P0001';
  end if;
  if v_ex.status = 'filled' then
    raise exception 'Esse extra já está com as vagas preenchidas.' using errcode = 'P0001';
  end if;
  if v_ex.starts_at <= now() then
    raise exception 'Esse turno já começou.' using errcode = 'P0001';
  end if;
  update public.extra_shifts e set status = 'cancelled' where e.id = p_extra;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- RPCs: oferta de extra do membro
-- ---------------------------------------------------------------------------------------------

-- 4. O membro (que faz plantão no grupo) se oferece para turnos em que está livre (sem plantão sobreposto, P-05).
create or replace function public.create_extra_offer(p_group uuid, p_slots jsonb, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_note text;
  v_s record;
  v_range record;
  v_list jsonb := '[]'::jsonb;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from public.group_members m where m.group_id = p_group and m.user_id = v_uid and m.on_duty
  ) then
    raise exception 'Você não faz plantão neste grupo.' using errcode = 'P0001';
  end if;
  v_note := public.clean_optional_note(p_note);
  perform public.extra_lock_user(v_uid);

  for v_s in select * from public.extra_parse_slots(p_slots, 62) loop
    select * into v_range from public.extra_slot_range(p_group, v_s.slot_date, v_s.slot_period);
    if v_range.starts_at <= now() then
      raise exception 'Um dos turnos já começou.' using errcode = 'P0001';
    end if;
    if public.has_shift_overlap(v_uid, v_range.starts_at, v_range.ends_at, '{}'::text[]) then
      raise exception 'Você já tem plantão em um dos turnos.' using errcode = 'P0001';
    end if;
    v_list := v_list || jsonb_build_object('date', v_s.slot_date::text, 'period', v_s.slot_period);
  end loop;
  if jsonb_array_length(v_list) = 0 then
    raise exception 'Escolha pelo menos um turno.' using errcode = 'P0001';
  end if;

  insert into public.extra_offers (group_id, user_id, slots, note)
  values (p_group, v_uid, v_list, v_note)
  returning id into v_id;
  return v_id;
end;
$$;

-- 5. Quem se ofereceu cancela a oferta pendente.
create or replace function public.cancel_extra_offer(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_o public.extra_offers;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  select * into v_o from public.extra_offers o where o.id = p_id and o.user_id = v_uid for update;
  if not found then
    raise exception 'Pedido não encontrado.' using errcode = 'P0001';
  end if;
  if v_o.status <> 'pending' then
    raise exception 'Pedido não está mais pendente.' using errcode = 'P0001';
  end if;
  update public.extra_offers o set status = 'cancelled', decided_at = now() where o.id = p_id;
end;
$$;

-- 6. O gerente decide. Aprovar é UMA transação: para cada turno aprovado revalida início e sobreposição da pessoa e
-- cria o plantão extra dela (1 vaga, já aceito). Se algum turno não vale mais, nada é gravado. Lista vazia = recusa.
create or replace function public.decide_extra_offer(p_id uuid, p_approved jsonb, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_note text;
  v_o public.extra_offers;
  v_s record;
  v_range record;
  v_extra uuid;
  v_done jsonb := '[]'::jsonb;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  v_note := public.clean_optional_note(p_note);

  select * into v_o from public.extra_offers o where o.id = p_id for update;
  -- Mesma mensagem para "não existe" e "não é gerente": não revela ofertas de outros grupos.
  if not found or not exists (
    select 1 from public.group_members m
    where m.group_id = v_o.group_id and m.user_id = v_uid and m.role = 'manager'
  ) then
    raise exception 'Pedido não encontrado.' using errcode = 'P0001';
  end if;
  if v_o.status <> 'pending' then
    raise exception 'Pedido não está mais pendente.' using errcode = 'P0001';
  end if;

  perform public.extra_lock_user(v_o.user_id);
  for v_s in select * from public.extra_parse_slots(coalesce(p_approved, '[]'::jsonb), 62) loop
    if not exists (
      select 1 from jsonb_array_elements(v_o.slots) x
      where x ->> 'date' = v_s.slot_date::text and x ->> 'period' = v_s.slot_period
    ) then
      raise exception 'Esse turno não está entre os oferecidos.' using errcode = 'P0001';
    end if;
    if not exists (
      select 1 from public.group_members m where m.group_id = v_o.group_id and m.user_id = v_o.user_id and m.on_duty
    ) then
      raise exception 'Essa pessoa não faz mais plantão neste grupo.' using errcode = 'P0001';
    end if;
    select * into v_range from public.extra_slot_range(v_o.group_id, v_s.slot_date, v_s.slot_period);
    if v_range.starts_at <= now() then
      raise exception 'Um dos turnos já começou. Aprove só os que ainda não começaram.' using errcode = 'P0001';
    end if;
    if public.has_shift_overlap(v_o.user_id, v_range.starts_at, v_range.ends_at, '{}'::text[]) then
      raise exception 'A pessoa já tem plantão em um dos turnos. Aprove só os livres.' using errcode = 'P0001';
    end if;
    insert into public.extra_shifts (group_id, date, period, starts_at, ends_at, slots, note, status, created_by)
    -- A observação da oferta é só da pessoa e dos gerentes (V-07): não vai para o extra, que todo o grupo lê.
    values (v_o.group_id, v_s.slot_date, v_s.slot_period, v_range.starts_at, v_range.ends_at, 1, null,
            'filled', v_uid)
    returning id into v_extra;
    insert into public.extra_assignments (extra_id, user_id, group_id, status, responded_at)
    values (v_extra, v_o.user_id, v_o.group_id, 'accepted', now());
    v_done := v_done || jsonb_build_object('date', v_s.slot_date::text, 'period', v_s.slot_period);
  end loop;

  update public.extra_offers o
     set status = case
           when jsonb_array_length(v_done) = 0 then 'rejected'
           when jsonb_array_length(v_done) = jsonb_array_length(o.slots) then 'approved'
           else 'partially_approved'
         end,
         approved_slots = case when jsonb_array_length(v_done) = 0 then null else v_done end,
         manager_note = v_note, decided_at = now(), decided_by = v_uid
   where o.id = p_id;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Permissões de execução: helpers só para o dono da função; RPCs para authenticated (anon nunca)
-- ---------------------------------------------------------------------------------------------

revoke execute on function public.extra_slot_range(uuid, date, text) from public, anon, authenticated;
revoke execute on function public.extra_parse_slots(jsonb, int) from public, anon, authenticated;
revoke execute on function public.extra_lock_user(uuid) from public, anon, authenticated;
revoke execute on function public.extra_refresh_status(uuid) from public, anon, authenticated;

revoke execute on function public.create_extra(uuid, date, text, int, uuid[], text) from public, anon;
revoke execute on function public.respond_extra(uuid, boolean) from public, anon;
revoke execute on function public.cancel_extra(uuid) from public, anon;
revoke execute on function public.create_extra_offer(uuid, jsonb, text) from public, anon;
revoke execute on function public.cancel_extra_offer(uuid) from public, anon;
revoke execute on function public.decide_extra_offer(uuid, jsonb, text) from public, anon;

grant execute on function public.create_extra(uuid, date, text, int, uuid[], text) to authenticated;
grant execute on function public.respond_extra(uuid, boolean) to authenticated;
grant execute on function public.cancel_extra(uuid) to authenticated;
grant execute on function public.create_extra_offer(uuid, jsonb, text) to authenticated;
grant execute on function public.cancel_extra_offer(uuid) to authenticated;
grant execute on function public.decide_extra_offer(uuid, jsonb, text) to authenticated;
