-- Fase 3: escalas nos grupos reais. O banco guarda a REGRA da escala (schedule_patterns), não os plantões:
-- cada cliente gera os plantões a partir das regras ativas (ids determinísticos). Materializar plantões fica
-- para a fase de trocas. Regras: P-02, G-04, G-05, G-09, A-11.
-- Leitura: membro ativo lê as regras do grupo (calendário e lotação do grupo). Escrita só pelas RPCs.

-- ---------------------------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------------------------

create table if not exists public.schedule_patterns (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null,
  user_id uuid not null,
  kind text not null check (kind in ('cycle', 'parity', 'weekdays')),
  parity text check (parity in ('even', 'odd')),
  -- 0 = domingo ... 6 = sábado
  weekdays int[] check (weekdays <@ array[0, 1, 2, 3, 4, 5, 6]),
  start_time time not null,
  -- cycle: primeiro plantão do ciclo; parity/weekdays: nada é gerado antes deste instante.
  anchor_start timestamptz not null,
  duty_hours numeric not null check (duty_hours between 1 and 48),
  cycle_hours int not null default 24 check (cycle_hours between 1 and 480),
  label text not null check (char_length(btrim(label)) between 1 and 60),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  -- Quando a regra foi desativada (trocada ou gerente deixou de fazer plantão). Os clientes só geram plantões que
  -- começam antes disso: os passados ficam, os futuros somem (P-02).
  ended_at timestamptz,
  constraint schedule_patterns_ended_at check (active or ended_at is not null),
  constraint schedule_patterns_member_fk
    foreign key (group_id, user_id) references public.group_members (group_id, user_id) on delete cascade,
  constraint schedule_patterns_parity_kind check (kind <> 'parity' or parity is not null),
  constraint schedule_patterns_weekdays_kind
    check (kind <> 'weekdays' or (weekdays is not null and cardinality(weekdays) between 1 and 7)),
  constraint schedule_patterns_cycle_kind check (kind <> 'cycle' or cycle_hours >= duty_hours)
);

create index if not exists schedule_patterns_group_id_idx on public.schedule_patterns (group_id) where active;
create index if not exists schedule_patterns_user_id_idx on public.schedule_patterns (user_id);
-- No máximo uma regra ativa por pessoa e grupo.
create unique index if not exists schedule_patterns_one_active_idx
  on public.schedule_patterns (group_id, user_id) where active;

comment on table public.schedule_patterns is
  'Regra recorrente da escala de cada pessoa em cada grupo (P-02). Os plantões são gerados pelos clientes.';

create table if not exists public.pattern_requests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null,
  user_id uuid not null,
  -- Escala desejada (PatternDraft em camelCase), validada ao pedir e ao aprovar.
  pattern jsonb not null check (jsonb_typeof(pattern) = 'object' and pg_column_size(pattern) < 4096),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles (id) on delete set null,
  constraint pattern_requests_member_fk
    foreign key (group_id, user_id) references public.group_members (group_id, user_id) on delete cascade
);

create index if not exists pattern_requests_user_id_idx on public.pattern_requests (user_id);
create index if not exists pattern_requests_group_id_idx on public.pattern_requests (group_id);
create unique index if not exists pattern_requests_one_pending_idx
  on public.pattern_requests (group_id, user_id) where status = 'pending';

comment on table public.pattern_requests is
  'Pedidos de mudança/cadastro de escala de quem já é membro (G-05); entrada em grupo fica em group_join_requests.';

-- ---------------------------------------------------------------------------------------------
-- RLS e privilégios
-- ---------------------------------------------------------------------------------------------

alter table public.schedule_patterns enable row level security;
alter table public.pattern_requests enable row level security;

revoke all on public.schedule_patterns from anon, authenticated;
revoke all on public.pattern_requests from anon, authenticated;
grant select on public.schedule_patterns to authenticated;
grant select on public.pattern_requests to authenticated;

drop policy if exists "schedule_patterns: ler do meu grupo" on public.schedule_patterns;
create policy "schedule_patterns: ler do meu grupo" on public.schedule_patterns
  for select to authenticated
  using (public.is_group_member(group_id));

drop policy if exists "pattern_requests: ler" on public.pattern_requests;
create policy "pattern_requests: ler" on public.pattern_requests
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_group_manager(group_id));

-- ---------------------------------------------------------------------------------------------
-- Helpers internos (ninguém além do dono da função executa)
-- ---------------------------------------------------------------------------------------------

-- Valida o jsonb do PatternDraft e devolve os campos já convertidos. Erros em pt-BR (P0001).
create or replace function public.pattern_fields(p jsonb)
returns table (
  kind text, parity text, weekdays int[], start_time time, anchor_start timestamptz,
  duty_hours numeric, cycle_hours int, label text
)
language plpgsql
stable
set search_path = ''
as $$
declare
  v_kind text;
  v_parity text;
  v_weekdays int[];
  v_start time;
  v_anchor timestamptz;
  v_duty numeric;
  v_cycle int := 24;
  v_label text;
begin
  if p is null or jsonb_typeof(p) <> 'object' or pg_column_size(p) >= 4096 then
    raise exception 'Escala inválida.' using errcode = 'P0001';
  end if;

  v_kind := p ->> 'kind';
  if v_kind is null or v_kind not in ('cycle', 'parity', 'weekdays') then
    raise exception 'Tipo de escala inválido.' using errcode = 'P0001';
  end if;

  if v_kind = 'parity' then
    v_parity := p ->> 'parity';
    if v_parity is null or v_parity not in ('even', 'odd') then
      raise exception 'Informe se a escala é de dias pares ou ímpares.' using errcode = 'P0001';
    end if;
  end if;

  if v_kind = 'weekdays' then
    if jsonb_typeof(p -> 'weekdays') <> 'array' or jsonb_array_length(p -> 'weekdays') not between 1 and 7
       or exists (
         select 1 from jsonb_array_elements(p -> 'weekdays') e(v)
         where jsonb_typeof(e.v) <> 'number' or (e.v #>> '{}') !~ '^[0-6]$'
       ) then
      raise exception 'Escolha os dias da semana da escala.' using errcode = 'P0001';
    end if;
    select array_agg(distinct (e.v #>> '{}')::int order by (e.v #>> '{}')::int)
      into v_weekdays
      from jsonb_array_elements(p -> 'weekdays') e(v);
  end if;

  if coalesce(p ->> 'startTime', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
    raise exception 'Horário de início inválido.' using errcode = 'P0001';
  end if;
  v_start := (p ->> 'startTime')::time;

  if jsonb_typeof(p -> 'anchorStart') = 'string' then
    begin
      v_anchor := (p ->> 'anchorStart')::timestamptz;
    exception when others then
      raise exception 'Data de início inválida.' using errcode = 'P0001';
    end;
    if v_anchor not between now() - interval '5 years' and now() + interval '2 years' then
      raise exception 'Data de início fora do intervalo permitido.' using errcode = 'P0001';
    end if;
  else
    -- Ausente: início de hoje em São Paulo.
    v_anchor := date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
  end if;

  if jsonb_typeof(p -> 'dutyHours') <> 'number' then
    raise exception 'Duração do plantão inválida.' using errcode = 'P0001';
  end if;
  v_duty := (p ->> 'dutyHours')::numeric;
  if v_duty not between 1 and 48 then
    raise exception 'A duração do plantão deve ficar entre 1 e 48 horas.' using errcode = 'P0001';
  end if;

  if v_kind = 'cycle' and jsonb_typeof(p -> 'cycleHours') = 'number' then
    if (p ->> 'cycleHours')::numeric <> round((p ->> 'cycleHours')::numeric)
       or (p ->> 'cycleHours')::numeric not between 1 and 480
       or (p ->> 'cycleHours')::numeric < v_duty then
      raise exception 'Ciclo da escala inválido.' using errcode = 'P0001';
    end if;
    v_cycle := (p ->> 'cycleHours')::int;
  elsif v_kind = 'cycle' and v_duty > v_cycle then
    raise exception 'Ciclo da escala inválido.' using errcode = 'P0001';
  end if;

  v_label := btrim(coalesce(p ->> 'label', ''));
  if char_length(v_label) not between 1 and 60 then
    raise exception 'Informe o nome da escala (até 60 letras).' using errcode = 'P0001';
  end if;

  return query select v_kind, v_parity, v_weekdays, v_start, v_anchor, v_duty, v_cycle, v_label;
end;
$$;

-- Aplica a escala: desativa a regra ativa anterior da pessoa no grupo e grava a nova. Devolve o id.
create or replace function public.apply_pattern(p_group uuid, p_user uuid, p_pattern jsonb, p_by uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  f record;
  v_id uuid;
begin
  select * into f from public.pattern_fields(p_pattern);
  -- Serializa as mudanças da mesma pessoa no grupo.
  perform 1 from public.group_members m where m.group_id = p_group and m.user_id = p_user for update;

  update public.schedule_patterns sp set active = false, ended_at = now()
   where sp.group_id = p_group and sp.user_id = p_user and sp.active;

  insert into public.schedule_patterns (group_id, user_id, kind, parity, weekdays, start_time, anchor_start,
                                        duty_hours, cycle_hours, label, created_by)
  values (p_group, p_user, f.kind, f.parity, f.weekdays, f.start_time, f.anchor_start, f.duty_hours,
          f.cycle_hours, f.label, p_by)
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------------------------

-- 1. Pede (ou, sendo gerente que faz plantão, aplica direto) a escala do usuário no grupo (G-05).
create or replace function public.request_pattern(p_group uuid, p_pattern jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_on_duty boolean;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;

  select m.role, m.on_duty into v_role, v_on_duty
    from public.group_members m
   where m.group_id = p_group and m.user_id = v_uid
   for update;
  if v_role is null then
    raise exception 'Você não é membro deste grupo.' using errcode = 'P0001';
  end if;
  if not v_on_duty then
    raise exception 'Quem só gerencia o grupo não tem escala de plantão.' using errcode = 'P0001';
  end if;

  perform public.pattern_fields(p_pattern);

  update public.pattern_requests r set status = 'cancelled', decided_at = now()
   where r.group_id = p_group and r.user_id = v_uid and r.status = 'pending';

  if v_role = 'manager' then
    v_id := public.apply_pattern(p_group, v_uid, p_pattern, v_uid);
    return jsonb_build_object('applied', true, 'id', v_id);
  end if;

  insert into public.pattern_requests (group_id, user_id, pattern)
  values (p_group, v_uid, p_pattern)
  returning id into v_id;
  return jsonb_build_object('applied', false, 'id', v_id);
end;
$$;

-- 2. Gerente aprova (aplica a escala) ou recusa o pedido de mudança.
create or replace function public.decide_pattern_request(p_id uuid, p_approve boolean, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_req public.pattern_requests;
  v_on_duty boolean;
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

  select * into v_req from public.pattern_requests r where r.id = p_id for update;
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
    select m.on_duty into v_on_duty
      from public.group_members m
     where m.group_id = v_req.group_id and m.user_id = v_req.user_id;
    if v_on_duty is distinct from true then
      raise exception 'Essa pessoa não faz plantão neste grupo.' using errcode = 'P0001';
    end if;
    perform public.apply_pattern(v_req.group_id, v_req.user_id, v_req.pattern, v_uid);
    update public.pattern_requests
       set status = 'approved', decided_at = now(), decided_by = v_uid
     where id = p_id;
  else
    update public.pattern_requests
       set status = 'rejected', note = nullif(btrim(p_note), ''), decided_at = now(), decided_by = v_uid
     where id = p_id;
  end if;
end;
$$;

-- 3. O dono cancela o próprio pedido pendente.
create or replace function public.cancel_pattern_request(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_req public.pattern_requests;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;

  select * into v_req from public.pattern_requests r where r.id = p_id and r.user_id = v_uid for update;
  if not found then
    raise exception 'Pedido não encontrado.' using errcode = 'P0001';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'Pedido não está mais pendente.' using errcode = 'P0001';
  end if;

  update public.pattern_requests set status = 'cancelled', decided_at = now() where id = p_id;
end;
$$;

-- 4. decide_join_request: ao aprovar, cria também a regra ativa a partir da escala do pedido de entrada.
-- (Corpo igual ao anterior + regra.) Escala inválida em pedido antigo não impede a entrada: a pessoa entra sem regra.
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
    begin
      perform public.apply_pattern(v_req.group_id, v_req.user_id, v_req.pattern, v_uid);
    exception when sqlstate 'P0001' then
      null; -- escala do pedido inválida: entra sem regra; a pessoa cadastra depois em "Minha escala"
    end;
  else
    update public.group_join_requests
       set status = 'rejected', note = nullif(btrim(p_note), ''), decided_at = now(), decided_by = v_uid
     where id = p_id;
  end if;
end;
$$;

-- 5. set_my_on_duty: desligar também desativa a regra ativa do próprio usuário no grupo (e cancela pedido pendente).
-- (Corpo igual ao anterior + desativação.)
create or replace function public.set_my_on_duty(p_group uuid, p_on_duty boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  if p_on_duty is null then
    raise exception 'Valor inválido.' using errcode = 'P0001';
  end if;

  select m.role into v_role
    from public.group_members m
   where m.group_id = p_group and m.user_id = v_uid
   for update;
  if v_role is null then
    raise exception 'Você não é membro deste grupo.' using errcode = 'P0001';
  end if;
  if v_role <> 'manager' then
    raise exception 'Só gerentes podem deixar de fazer plantão.' using errcode = 'P0001';
  end if;

  update public.group_members set on_duty = p_on_duty where group_id = p_group and user_id = v_uid;

  if not p_on_duty then
    update public.schedule_patterns sp set active = false, ended_at = now()
     where sp.group_id = p_group and sp.user_id = v_uid and sp.active;
    update public.pattern_requests r set status = 'cancelled', decided_at = now()
     where r.group_id = p_group and r.user_id = v_uid and r.status = 'pending';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Permissões de execução
-- ---------------------------------------------------------------------------------------------

revoke execute on function public.pattern_fields(jsonb) from public, anon, authenticated;
revoke execute on function public.apply_pattern(uuid, uuid, jsonb, uuid) from public, anon, authenticated;
revoke execute on function public.request_pattern(uuid, jsonb) from public, anon;
revoke execute on function public.decide_pattern_request(uuid, boolean, text) from public, anon;
revoke execute on function public.cancel_pattern_request(uuid) from public, anon;

grant execute on function public.request_pattern(uuid, jsonb) to authenticated;
grant execute on function public.decide_pattern_request(uuid, boolean, text) to authenticated;
grant execute on function public.cancel_pattern_request(uuid) to authenticated;
