-- Escala individual (sem grupo). Regras: P-09 (escala pessoal), V-08 (só o dono vê), A-22.
--
-- Cada escala pessoal é um GRUPO DE UMA PESSOA SÓ (`groups.kind = 'personal'`, sem código de convite), criado pelo
-- servidor; a pessoa é a única `manager` e faz plantão. Assim tudo que já existe vale sem redefinir nenhuma função de
-- geração: regras (`schedule_patterns`), ids `sh_<regra>_<yyyyMMddHH>`, sobreposição (P-05, `user_shifts_between`),
-- lembretes (N-01/N-02), falta/atestado (`shift_absences`) e o RLS (`is_group_member` = só o dono). A pessoa pode ter
-- várias escalas pessoais, cada uma com nome, cor e turnos.
-- Folga e falta são DIRETAS (ela é a única gerente): `set_personal_day_off` e as RPCs de falta já existentes.
-- Troca pessoal: não há colega no app para aceitar. A pessoa registra "troquei com Fulano" (contato pessoal: nome livre,
-- cor e ícone, só dela). O plantão que passou adiante vira `shift_overrides.status = 'given_away'` (fora da sobreposição e
-- dos lembretes, porque as consultas só contam scheduled/swapped/absent) e, se houve contrapartida, o plantão recebido é
-- um extra gravado no grupo pessoal (já aceito, 1 vaga), que conta na sobreposição e nos lembretes.
-- Guardas por TRIGGER (como a A-17): o grupo pessoal não aceita pedido de troca, extra, oferta, folga por pedido, pedido
-- de entrada nem outros membros. Os extras só entram pelas RPCs desta migration (`app.personal_rpc`).
-- Nada aqui altera migrations já aplicadas.

-- ---------------------------------------------------------------------------------------------
-- groups: tipo do grupo e código de convite opcional
-- ---------------------------------------------------------------------------------------------

alter table public.groups add column if not exists kind text not null default 'team';
alter table public.groups drop constraint if exists groups_kind_check;
alter table public.groups add constraint groups_kind_check check (kind in ('team', 'personal'));

alter table public.groups alter column invite_code drop not null;
alter table public.groups drop constraint if exists groups_invite_code_kind;
alter table public.groups
  add constraint groups_invite_code_kind check ((kind = 'team') = (invite_code is not null));

create index if not exists groups_personal_creator_idx on public.groups (created_by) where kind = 'personal';

comment on column public.groups.kind is
  'team = grupo de equipe; personal = escala pessoal de uma pessoa só (P-09): sem código, ninguém mais vê (V-08). Fora do grant de update.';

-- ---------------------------------------------------------------------------------------------
-- shift_overrides: plantão que a pessoa passou adiante numa troca pessoal
-- ---------------------------------------------------------------------------------------------

alter table public.shift_overrides drop constraint if exists shift_overrides_status_check;
alter table public.shift_overrides
  add constraint shift_overrides_status_check
  check (status in ('scheduled', 'swapped', 'absent', 'day_off', 'given_away'));

comment on column public.shift_overrides.status is
  'scheduled/swapped = ativo; absent = falta ou atestado (V-06); day_off = folga; given_away = passado adiante numa troca pessoal (só grupo pessoal, P-09).';

-- ---------------------------------------------------------------------------------------------
-- Contatos pessoais e trocas pessoais (só o dono lê e escreve)
-- ---------------------------------------------------------------------------------------------

create table if not exists public.personal_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  color text not null default 'sky' check (color in ('teal', 'rose', 'violet', 'sky', 'lime', 'orange')),
  icon text not null default 'user'
    check (icon in ('user', 'heart', 'star', 'stethoscope', 'smile', 'briefcase', 'house', 'coffee', 'shield', 'flower')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists personal_contacts_user_idx on public.personal_contacts (user_id);

comment on table public.personal_contacts is
  'Contatos pessoais do dono (nome livre, cor e ícone) para registrar trocas na escala pessoal. Só o dono vê (V-08).';

drop trigger if exists personal_contacts_touch_updated_at on public.personal_contacts;
create trigger personal_contacts_touch_updated_at
  before update on public.personal_contacts
  for each row execute function public.touch_updated_at();

create table if not exists public.personal_swaps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  -- Plantão que a pessoa passou adiante (id da regra; a linha de override tem status given_away).
  shift_id text not null unique references public.shift_overrides (id) on delete cascade,
  -- Quem recebeu. Contato apagado fica nulo (a troca continua registrada).
  contact_id uuid references public.personal_contacts (id) on delete set null,
  -- Plantão recebido em troca (extra gravado no grupo pessoal), se houve contrapartida.
  received_extra_id uuid references public.extra_shifts (id) on delete set null,
  note text check (note is null or char_length(note) between 1 and 500),
  created_at timestamptz not null default now()
);

create index if not exists personal_swaps_user_idx on public.personal_swaps (user_id);
create index if not exists personal_swaps_group_idx on public.personal_swaps (group_id);

comment on table public.personal_swaps is
  'Trocas registradas pela própria pessoa na escala pessoal (P-09). Sem pedido nem aceite; só o dono vê (V-08).';

alter table public.personal_contacts enable row level security;
alter table public.personal_swaps enable row level security;

revoke all on public.personal_contacts from anon, authenticated;
revoke all on public.personal_swaps from anon, authenticated;
grant select, delete on public.personal_contacts to authenticated;
grant insert (name, color, icon) on public.personal_contacts to authenticated;
grant update (name, color, icon) on public.personal_contacts to authenticated;
grant select on public.personal_swaps to authenticated;

drop policy if exists "personal_contacts: ler os meus" on public.personal_contacts;
create policy "personal_contacts: ler os meus" on public.personal_contacts
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "personal_contacts: criar os meus" on public.personal_contacts;
create policy "personal_contacts: criar os meus" on public.personal_contacts
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "personal_contacts: editar os meus" on public.personal_contacts;
create policy "personal_contacts: editar os meus" on public.personal_contacts
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "personal_contacts: apagar os meus" on public.personal_contacts;
create policy "personal_contacts: apagar os meus" on public.personal_contacts
  for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "personal_swaps: ler as minhas" on public.personal_swaps;
create policy "personal_swaps: ler as minhas" on public.personal_swaps
  for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- Guardas por trigger
-- ---------------------------------------------------------------------------------------------

create or replace function public.is_personal_group(p_group uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.groups g where g.id = p_group and g.kind = 'personal');
$$;

-- Grupo pessoal não recebe pedido de troca, extra, oferta de extra, pedido de folga nem pedido de entrada.
-- Os extras (e só eles) entram pelas RPCs de troca pessoal, que ligam `app.personal_rpc` na transação.
create or replace function public.guard_team_group()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_personal_group(new.group_id)
     and not (tg_table_name in ('extra_shifts', 'extra_assignments')
              and coalesce(current_setting('app.personal_rpc', true), '') = 'on') then
    raise exception 'A escala pessoal não tem pedidos, trocas com colegas, extras nem convites.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists swap_requests_guard_personal on public.swap_requests;
create trigger swap_requests_guard_personal before insert on public.swap_requests
  for each row execute function public.guard_team_group();
drop trigger if exists extra_shifts_guard_personal on public.extra_shifts;
create trigger extra_shifts_guard_personal before insert on public.extra_shifts
  for each row execute function public.guard_team_group();
drop trigger if exists extra_assignments_guard_personal on public.extra_assignments;
create trigger extra_assignments_guard_personal before insert on public.extra_assignments
  for each row execute function public.guard_team_group();
drop trigger if exists extra_offers_guard_personal on public.extra_offers;
create trigger extra_offers_guard_personal before insert on public.extra_offers
  for each row execute function public.guard_team_group();
drop trigger if exists leave_requests_guard_personal on public.leave_requests;
create trigger leave_requests_guard_personal before insert on public.leave_requests
  for each row execute function public.guard_team_group();
drop trigger if exists group_join_requests_guard_personal on public.group_join_requests;
create trigger group_join_requests_guard_personal before insert on public.group_join_requests
  for each row execute function public.guard_team_group();

-- No grupo pessoal só existe o criador, como gerente que faz plantão (nada de membros, papéis ou "só gestão").
create or replace function public.guard_personal_members()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
begin
  select g.created_by into v_owner from public.groups g where g.id = new.group_id and g.kind = 'personal';
  if found and (new.user_id is distinct from v_owner or new.role <> 'manager' or new.on_duty is not true) then
    raise exception 'A escala pessoal é só sua: não tem outros membros nem mudança de papel.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists group_members_guard_personal on public.group_members;
create trigger group_members_guard_personal before insert or update on public.group_members
  for each row execute function public.guard_personal_members();

-- ---------------------------------------------------------------------------------------------
-- Helpers internos
-- ---------------------------------------------------------------------------------------------

-- A escala pessoal `p_group` é da pessoa logada? Mesma mensagem para "não existe", "não é pessoal" e "é de outra pessoa".
create or replace function public.personal_group_of(p_uid uuid, p_group uuid)
returns public.groups
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  g public.groups;
begin
  select * into g from public.groups x where x.id = p_group and x.kind = 'personal' and x.created_by = p_uid;
  if not found then
    raise exception 'Escala pessoal não encontrada.' using errcode = 'P0001';
  end if;
  return g;
end;
$$;

-- Nenhum plantão futuro (120 dias) da regra `p_pattern` pode se sobrepor a outro plantão da pessoa, em qualquer grupo
-- ou escala pessoal (P-05: ninguém está em dois plantões ao mesmo tempo). Erro desfaz a transação inteira.
create or replace function public.personal_check_overlap(p_pattern uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.schedule_patterns;
  g public.groups;
  r record;
begin
  select * into p from public.schedule_patterns sp where sp.id = p_pattern;
  select * into g from public.groups x where x.id = p.group_id;
  for r in
    select s as st from public.pattern_starts(p, now(), now() + interval '120 days') s
  loop
    if public.has_shift_overlap(
      p.user_id, r.st, r.st + make_interval(secs => p.duty_hours * 3600),
      array['sh_' || p.id::text || '_' || to_char(r.st at time zone g.timezone, 'YYYYMMDDHH24')]
    ) then
      raise exception 'Essa escala bate com outro plantão seu em %. Ninguém fica em dois plantões ao mesmo tempo.',
        to_char(r.st at time zone g.timezone, 'DD/MM "às" HH24"h"') using errcode = 'P0001';
    end if;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- RPCs: escalas pessoais
-- ---------------------------------------------------------------------------------------------

-- 1. Cria uma escala pessoal (grupo de uma pessoa só) com a regra.
create or replace function public.create_personal_schedule(p_name text, p_color text, p_pattern jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_name text := btrim(coalesce(p_name, ''));
  v_color text := coalesce(p_color, 'sky');
  v_group uuid;
  v_pattern uuid;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  if char_length(v_name) not between 1 and 80 then
    raise exception 'Informe o nome da escala (até 80 letras).' using errcode = 'P0001';
  end if;
  if v_color not in ('teal', 'rose', 'violet', 'sky', 'lime', 'orange') then
    raise exception 'Cor inválida.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.groups g where g.kind = 'personal' and g.created_by = v_uid) >= 20 then
    raise exception 'Você já tem escalas pessoais demais. Exclua alguma que não usa mais.' using errcode = 'P0001';
  end if;
  perform public.pattern_fields(p_pattern);

  insert into public.groups (name, color, kind, invite_code, timezone, min_staff_day, min_staff_night, created_by)
  values (v_name, v_color, 'personal', null,
          coalesce((select p.timezone from public.profiles p where p.id = v_uid), 'America/Sao_Paulo'), 0, 0, v_uid)
  returning id into v_group;
  insert into public.group_members (group_id, user_id, role, on_duty) values (v_group, v_uid, 'manager', true);

  v_pattern := public.apply_pattern(v_group, v_uid, p_pattern, v_uid);
  perform public.personal_check_overlap(v_pattern);
  return jsonb_build_object('groupId', v_group, 'patternId', v_pattern);
end;
$$;

-- 2. Muda a regra da escala pessoal (direto, sem aprovação): a anterior fica inativa e os plantões futuros dela somem.
create or replace function public.set_personal_schedule(p_group uuid, p_pattern jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_pattern uuid;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  perform public.personal_group_of(v_uid, p_group);
  perform public.pattern_fields(p_pattern);
  v_pattern := public.apply_pattern(p_group, v_uid, p_pattern, v_uid);
  perform public.personal_check_overlap(v_pattern);
  return jsonb_build_object('groupId', p_group, 'patternId', v_pattern);
end;
$$;

-- 3. Encerra a regra ativa: os plantões passados ficam (histórico e Meu mês), os futuros somem (P-02).
create or replace function public.end_personal_schedule(p_group uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_rows int;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  perform public.personal_group_of(v_uid, p_group);
  update public.schedule_patterns sp set active = false, ended_at = now()
   where sp.group_id = p_group and sp.user_id = v_uid and sp.active;
  get diagnostics v_rows = row_count;
  return v_rows > 0;
end;
$$;

-- 4. Exclui a escala pessoal inteira (apaga também o histórico dela).
create or replace function public.delete_personal_schedule(p_group uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  perform public.personal_group_of(v_uid, p_group);
  delete from public.groups g where g.id = p_group;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- RPCs: folga direta e troca pessoal
-- ---------------------------------------------------------------------------------------------

-- Plantão (de regra) de uma escala pessoal da pessoa logada, já travado. Erro igual para o que não é dela.
create or replace function public.personal_shift_lock(p_uid uuid, p_shift text)
returns public.shift_overrides
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_s record;
  v_o public.shift_overrides;
begin
  select * into v_s from public.shift_state(p_shift);
  if not found or not public.is_personal_group(v_s.group_id)
     or not exists (select 1 from public.groups g where g.id = v_s.group_id and g.created_by = p_uid) then
    raise exception 'Plantão não encontrado.' using errcode = 'P0001';
  end if;
  perform public.lock_shift_overrides(array[p_shift]);
  select * into v_o from public.shift_overrides o where o.id = p_shift;
  if v_o.assigned_user_id <> p_uid then
    raise exception 'Plantão não encontrado.' using errcode = 'P0001';
  end if;
  return v_o;
end;
$$;

-- 5. Folga direta (sem pedido): liga ou desliga. Só plantão que ainda não começou; falta e troca bloqueiam.
create or replace function public.set_personal_day_off(p_shift text, p_on boolean)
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
  if p_on is null then
    raise exception 'Valor inválido.' using errcode = 'P0001';
  end if;
  v_o := public.personal_shift_lock(v_uid, p_shift);

  if p_on then
    if v_o.status = 'day_off' then
      return;
    end if;
    if v_o.status = 'absent' then
      raise exception 'Esse plantão tem falta ou atestado. Remova o registro antes.' using errcode = 'P0001';
    end if;
    if v_o.status <> 'scheduled' then
      raise exception 'Esse plantão foi trocado. Desfaça a troca antes.' using errcode = 'P0001';
    end if;
    if v_o.starts_at <= now() then
      raise exception 'Esse plantão já começou. Use falta ou atestado.' using errcode = 'P0001';
    end if;
    update public.shift_overrides o set status = 'day_off', updated_at = now() where o.id = p_shift;
  else
    if v_o.status <> 'day_off' then
      raise exception 'Esse plantão não é uma folga.' using errcode = 'P0001';
    end if;
    update public.shift_overrides o set status = 'scheduled', updated_at = now() where o.id = p_shift;
  end if;
end;
$$;

-- 6. Registra a troca: o plantão sai da agenda ("trocado com Fulano") e, se `p_received` ({date, period}), o plantão
-- recebido entra como extra já aceito da própria escala. Sem pedido, sem aceite e sem antecedência mínima (T-05 não vale).
create or replace function public.register_personal_swap(
  p_shift text, p_contact uuid, p_note text default null, p_received jsonb default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_o public.shift_overrides;
  v_note text;
  v_range record;
  v_date date;
  v_period text;
  v_extra uuid;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  if p_contact is null or not exists (
    select 1 from public.personal_contacts c where c.id = p_contact and c.user_id = v_uid
  ) then
    raise exception 'Contato não encontrado.' using errcode = 'P0001';
  end if;
  v_note := public.clean_optional_note(p_note);
  v_o := public.personal_shift_lock(v_uid, p_shift);
  if v_o.status = 'day_off' then
    raise exception 'Esse plantão é uma folga. Desfaça a folga antes.' using errcode = 'P0001';
  end if;
  if v_o.status = 'absent' then
    raise exception 'Esse plantão tem falta ou atestado. Remova o registro antes.' using errcode = 'P0001';
  end if;
  if v_o.status <> 'scheduled' then
    raise exception 'Esse plantão já foi trocado.' using errcode = 'P0001';
  end if;

  perform set_config('app.personal_rpc', 'on', true);
  update public.shift_overrides o set status = 'given_away', updated_at = now() where o.id = p_shift;

  if p_received is not null and jsonb_typeof(p_received) = 'object' then
    begin
      v_date := (p_received ->> 'date')::date;
    exception when others then
      raise exception 'Escolha o dia do plantão que você recebe.' using errcode = 'P0001';
    end;
    v_period := p_received ->> 'period';
    if v_date is null or v_period is null or v_period not in ('day', 'night') then
      raise exception 'Escolha o dia e o turno do plantão que você recebe.' using errcode = 'P0001';
    end if;
    select * into v_range from public.extra_slot_range(v_o.group_id, v_date, v_period);
    if public.has_shift_overlap(v_uid, v_range.starts_at, v_range.ends_at, '{}'::text[]) then
      raise exception 'Você já tem plantão nesse horário. Ninguém fica em dois plantões ao mesmo tempo.'
        using errcode = 'P0001';
    end if;
    insert into public.extra_shifts (group_id, date, period, starts_at, ends_at, slots, status, created_by)
    values (v_o.group_id, v_date, v_period, v_range.starts_at, v_range.ends_at, 1, 'filled', v_uid)
    returning id into v_extra;
    insert into public.extra_assignments (extra_id, user_id, group_id, status, responded_at)
    values (v_extra, v_uid, v_o.group_id, 'accepted', now());
  end if;
  perform set_config('app.personal_rpc', 'off', true);

  insert into public.personal_swaps (user_id, group_id, shift_id, contact_id, received_extra_id, note)
  values (v_uid, v_o.group_id, p_shift, p_contact, v_extra, v_note)
  returning id into v_id;
  return v_id;
end;
$$;

-- 7. Desfaz a troca: o plantão volta à agenda e o recebido em troca (se houve) sai.
create or replace function public.undo_personal_swap(p_swap uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_s public.personal_swaps;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  select * into v_s from public.personal_swaps s where s.id = p_swap and s.user_id = v_uid for update;
  if not found then
    raise exception 'Troca não encontrada.' using errcode = 'P0001';
  end if;
  delete from public.personal_swaps s where s.id = p_swap;
  if v_s.received_extra_id is not null then
    delete from public.extra_shifts e where e.id = v_s.received_extra_id;
  end if;
  update public.shift_overrides o set status = 'scheduled', updated_at = now()
   where o.id = v_s.shift_id and o.status = 'given_away';
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Permissões de execução
-- ---------------------------------------------------------------------------------------------

revoke execute on function public.is_personal_group(uuid) from public, anon, authenticated;
revoke execute on function public.guard_team_group() from public, anon, authenticated;
revoke execute on function public.guard_personal_members() from public, anon, authenticated;
revoke execute on function public.personal_group_of(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.personal_check_overlap(uuid) from public, anon, authenticated;
revoke execute on function public.personal_shift_lock(uuid, text) from public, anon, authenticated;
revoke execute on function public.create_personal_schedule(text, text, jsonb) from public, anon;
revoke execute on function public.set_personal_schedule(uuid, jsonb) from public, anon;
revoke execute on function public.end_personal_schedule(uuid) from public, anon;
revoke execute on function public.delete_personal_schedule(uuid) from public, anon;
revoke execute on function public.set_personal_day_off(text, boolean) from public, anon;
revoke execute on function public.register_personal_swap(text, uuid, text, jsonb) from public, anon;
revoke execute on function public.undo_personal_swap(uuid) from public, anon;

grant execute on function public.create_personal_schedule(text, text, jsonb) to authenticated;
grant execute on function public.set_personal_schedule(uuid, jsonb) to authenticated;
grant execute on function public.end_personal_schedule(uuid) to authenticated;
grant execute on function public.delete_personal_schedule(uuid) to authenticated;
grant execute on function public.set_personal_day_off(text, boolean) to authenticated;
grant execute on function public.register_personal_swap(text, uuid, text, jsonb) to authenticated;
grant execute on function public.undo_personal_swap(uuid) to authenticated;
