-- Fase 5: trocas reais entre pessoas do grupo (trocar, desfazer, pedir de volta) com aceite transacional.
-- Regras: T-01..T-06, P-02, P-05, P-06, V-02, A-14.
--
-- Os plantões continuam NÃO sendo gravados: cada cliente gera os plantões das regras (ids `sh_<regra>_<yyyyMMddHH>`).
-- Só o plantão que mudou de mãos ganha uma linha em `shift_overrides` (id = o id determinístico), e a cadeia de
-- transferências (T-06) fica em `shift_transfers`, com RLS própria. `swap_requests` guarda os pedidos.
-- Escrita só pelas RPCs `security definer` (search_path ''), nunca direto. Notificações ficam para a Fase 8.
-- Expiração: `expire_swap_requests()` marca como expirados os pedidos cujo plantão já começou; toda RPC e o
-- snapshot do app a chamam. A Fase 8 pode agendá-la no pg_cron (a cada minuto) sem mudar nada.

-- ---------------------------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------------------------

create table if not exists public.shift_overrides (
  -- id determinístico do plantão gerado pela regra: sh_<uuid da regra>_<yyyyMMddHH no fuso do grupo>.
  id text primary key check (id ~ '^sh_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}_[0-9]{10}$'),
  group_id uuid not null references public.groups (id) on delete cascade,
  pattern_id uuid not null,
  -- Dono original (P-06). Só as RPCs leem: a coluna não é concedida ao app (V-02/T-06).
  original_user_id uuid not null references public.profiles (id) on delete cascade,
  assigned_user_id uuid not null references public.profiles (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  period text not null check (period in ('day', 'night')),
  kind text not null default 'regular' check (kind = 'regular'),
  status text not null default 'scheduled' check (status in ('scheduled', 'swapped')),
  updated_at timestamptz not null default now()
);

create index if not exists shift_overrides_group_id_idx on public.shift_overrides (group_id, ends_at);
create index if not exists shift_overrides_assigned_idx on public.shift_overrides (assigned_user_id, starts_at);

comment on table public.shift_overrides is
  'Plantões gerados por regra que mudaram de mãos (P-02, A-14). Só existe linha para plantão que mudou.';

create table if not exists public.swap_requests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  kind text not null check (kind in ('swap', 'undo', 'return')),
  requester_id uuid not null references public.profiles (id) on delete cascade,
  target_id uuid not null references public.profiles (id) on delete cascade,
  requester_shift_id text not null,
  -- swap: plantões do alvo que o solicitante cobre em troca; return: plantões do solicitante oferecidos; undo: o 2º da troca.
  offered_shift_ids text[] not null default '{}' check (cardinality(offered_shift_ids) <= 31),
  accepted_shift_id text,
  message text not null check (char_length(btrim(message)) between 1 and 500),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'cancelled', 'expired')),
  undo_of uuid references public.swap_requests (id) on delete cascade,
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  -- Quando o plantão (o mais próximo envolvido) começa: depois disso o pedido expira.
  expires_at timestamptz not null,
  constraint swap_requests_distinct_people check (requester_id <> target_id),
  constraint swap_requests_undo_ref check ((kind = 'undo') = (undo_of is not null))
);

create index if not exists swap_requests_requester_idx on public.swap_requests (requester_id);
create index if not exists swap_requests_target_idx on public.swap_requests (target_id);
create index if not exists swap_requests_group_idx on public.swap_requests (group_id);
create index if not exists swap_requests_pending_idx on public.swap_requests (expires_at) where status = 'pending';

comment on table public.swap_requests is 'Pedidos de troca, de desfazer e de devolução (T-01..T-04), visíveis às duas pessoas e ao gerente.';

-- Cadeia de transferências de cada plantão (T-06): só quem está nela e o gerente do grupo leem.
create table if not exists public.shift_transfers (
  id uuid primary key default gen_random_uuid(),
  shift_id text not null references public.shift_overrides (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  seq int not null check (seq >= 1),
  type text not null check (type in ('swap', 'cover', 'undo', 'return', 'extra', 'leave')),
  from_user_id uuid not null references public.profiles (id) on delete cascade,
  to_user_id uuid not null references public.profiles (id) on delete cascade,
  at timestamptz not null default now(),
  request_id uuid references public.swap_requests (id) on delete set null,
  unique (shift_id, seq)
);

create index if not exists shift_transfers_group_idx on public.shift_transfers (group_id);

comment on table public.shift_transfers is 'Eventos da cadeia de cada plantão trocado (P-06); visível só a quem está nela e ao gerente (T-06).';

-- ---------------------------------------------------------------------------------------------
-- Helpers de leitura (security definer: não passam pelo RLS)
-- ---------------------------------------------------------------------------------------------

-- A pessoa logada está na cadeia deste plantão (já teve ou tem o plantão)?
create or replace function public.in_shift_chain(p_shift text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.shift_transfers t
    where t.shift_id = p_shift and (select auth.uid()) in (t.from_user_id, t.to_user_id)
  );
$$;

-- ---------------------------------------------------------------------------------------------
-- RLS e privilégios
-- ---------------------------------------------------------------------------------------------

alter table public.shift_overrides enable row level security;
alter table public.swap_requests enable row level security;
alter table public.shift_transfers enable row level security;

revoke all on public.shift_overrides from anon, authenticated;
revoke all on public.swap_requests from anon, authenticated;
revoke all on public.shift_transfers from anon, authenticated;
-- original_user_id fica de fora de propósito: quem não está na cadeia não descobre o dono original.
grant select (id, group_id, pattern_id, assigned_user_id, starts_at, ends_at, period, kind, status, updated_at)
  on public.shift_overrides to authenticated;
grant select on public.swap_requests to authenticated;
grant select on public.shift_transfers to authenticated;

drop policy if exists "shift_overrides: ler do meu grupo" on public.shift_overrides;
create policy "shift_overrides: ler do meu grupo" on public.shift_overrides
  for select to authenticated
  using (public.is_group_member(group_id));

drop policy if exists "swap_requests: ler" on public.swap_requests;
create policy "swap_requests: ler" on public.swap_requests
  for select to authenticated
  using (
    requester_id = (select auth.uid())
    or target_id = (select auth.uid())
    or public.is_group_manager(group_id)
  );

drop policy if exists "shift_transfers: ler a cadeia" on public.shift_transfers;
create policy "shift_transfers: ler a cadeia" on public.shift_transfers
  for select to authenticated
  using (
    public.is_group_member(group_id)
    and (public.is_group_manager(group_id) or public.in_shift_chain(shift_id))
  );

-- ---------------------------------------------------------------------------------------------
-- Geração das regras no banco (porte fiel de generateShifts, src/lib/schedule/generate.ts)
-- ---------------------------------------------------------------------------------------------

-- Inícios de plantão que a regra gera em [p_from, p_to), no fuso do grupo. Nada antes da âncora.
-- cycle: âncora + k * ciclo; parity: dia do mês par/ímpar no fuso do grupo, na hora de início; weekdays: dia da
-- semana no fuso do grupo (0 = domingo), na hora de início. Não olha `active`/`ended_at` (quem chama decide).
create or replace function public.pattern_starts(p public.schedule_patterns, p_from timestamptz, p_to timestamptz)
returns setof timestamptz
language plpgsql
stable
set search_path = ''
as $$
declare
  v_tz text;
  v_cycle_s numeric;
begin
  select g.timezone into v_tz from public.groups g where g.id = p.group_id;
  v_tz := coalesce(v_tz, 'America/Sao_Paulo');

  if p.kind = 'cycle' then
    v_cycle_s := p.cycle_hours * 3600;
    return query
      select p.anchor_start + make_interval(secs => k * v_cycle_s)
        from generate_series(
          greatest(0, ceil(extract(epoch from (p_from - p.anchor_start)) / v_cycle_s))::bigint,
          floor(extract(epoch from (p_to - p.anchor_start)) / v_cycle_s)::bigint
        ) k
       where p.anchor_start + make_interval(secs => k * v_cycle_s) >= p_from
         and p.anchor_start + make_interval(secs => k * v_cycle_s) < p_to;
    return;
  end if;

  return query
    select s.st
      from (
        select d::date as dd, (d::date + p.start_time) at time zone v_tz as st
          from generate_series(
            ((p_from at time zone v_tz)::date - 1)::timestamp,
            ((p_to at time zone v_tz)::date + 1)::timestamp,
            interval '1 day'
          ) d
      ) s
     where s.st >= p.anchor_start and s.st >= p_from and s.st < p_to
       and case
             when p.kind = 'parity' then
               (extract(day from s.dd)::int % 2) = case p.parity when 'even' then 0 else 1 end
             else extract(dow from s.dd)::int = any (p.weekdays)
           end
     order by s.st;
end;
$$;

-- O plantão `p_id` (sh_<regra>_<yyyyMMddHH>) é gerado por alguma regra (ativa, ou inativa com início antes de
-- ended_at)? Devolve a linha gerada (dono = dono da regra) ou nada. O hífen/hora do id é lido no fuso do grupo; dentro
-- de uma hora só cabe um início (duração e ciclo >= 1 h), então minutos como 07:30 também batem.
create or replace function public.generated_shift(p_id text)
returns table (
  group_id uuid, pattern_id uuid, user_id uuid, starts_at timestamptz, ends_at timestamptz, period text
)
language plpgsql
stable
set search_path = ''
as $$
declare
  v_m text[];
  v_p public.schedule_patterns;
  v_g public.groups;
  v_hour timestamptz;
  v_start timestamptz;
begin
  v_m := regexp_match(coalesce(p_id, ''),
    '^sh_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})_([0-9]{10})$');
  if v_m is null then
    return;
  end if;

  select * into v_p from public.schedule_patterns sp where sp.id = v_m[1]::uuid;
  if not found then
    return;
  end if;
  select * into v_g from public.groups g where g.id = v_p.group_id;

  begin
    v_hour := make_timestamp(substr(v_m[2], 1, 4)::int, substr(v_m[2], 5, 2)::int, substr(v_m[2], 7, 2)::int,
                             substr(v_m[2], 9, 2)::int, 0, 0) at time zone v_g.timezone;
  exception when others then
    return; -- data/hora impossível no id
  end;

  select st into v_start from public.pattern_starts(v_p, v_hour, v_hour + interval '1 hour') st limit 1;
  if v_start is null or not (v_p.active or v_start < v_p.ended_at) then
    return;
  end if;

  return query
    select v_p.group_id, v_p.id, v_p.user_id, v_start,
           v_start + make_interval(secs => v_p.duty_hours * 3600),
           case
             when (v_start at time zone v_g.timezone)::time >= v_g.day_start
              and (v_start at time zone v_g.timezone)::time < v_g.night_start then 'day'
             else 'night'
           end;
end;
$$;

-- Estado atual do plantão: o override se existe (o plantão com troca continua existindo mesmo se a regra mudar, P-02);
-- senão o gerado pela regra (dono = dono original, sem troca).
create or replace function public.shift_state(p_id text)
returns table (
  id text, group_id uuid, pattern_id uuid, original_user_id uuid, assigned_user_id uuid,
  starts_at timestamptz, ends_at timestamptz, period text, status text, has_override boolean
)
language plpgsql
stable
set search_path = ''
as $$
begin
  return query
    select o.id, o.group_id, o.pattern_id, o.original_user_id, o.assigned_user_id, o.starts_at, o.ends_at,
           o.period, o.status, true
      from public.shift_overrides o where o.id = p_id;
  if found then
    return;
  end if;
  return query
    select p_id, s.group_id, s.pattern_id, s.user_id, s.user_id, s.starts_at, s.ends_at, s.period,
           'scheduled'::text, false
      from public.generated_shift(p_id) s;
end;
$$;

-- Plantões da pessoa (em QUALQUER grupo, P-05) que tocam [p_from, p_to): os gerados pelas regras dela que não têm
-- override + os overrides atribuídos a ela. Faltas, folgas e extras ainda são locais (Fases 6 e 7) e não entram.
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
   where o.assigned_user_id = p_user and o.status in ('scheduled', 'swapped')
     and o.starts_at < p_to and o.ends_at > p_from;
$$;

-- A pessoa já tem plantão que se sobrepõe a [p_from, p_to), em qualquer grupo (fora `p_exclude`)?
create or replace function public.has_shift_overlap(p_user uuid, p_from timestamptz, p_to timestamptz, p_exclude text[])
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.user_shifts_between(p_user, p_from, p_to) s
    where s.id <> all (coalesce(p_exclude, '{}'::text[]))
  );
$$;

-- ---------------------------------------------------------------------------------------------
-- Helpers de escrita (internos)
-- ---------------------------------------------------------------------------------------------

-- Cria (se faltar) e trava as linhas de override dos plantões, em ordem de id (sem deadlock). Erro se algum não existe.
create or replace function public.lock_shift_overrides(p_ids text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id text;
begin
  for v_id in select distinct x from unnest(p_ids) x order by x loop
    insert into public.shift_overrides (id, group_id, pattern_id, original_user_id, assigned_user_id, starts_at,
                                        ends_at, period, status)
    select v_id, s.group_id, s.pattern_id, s.user_id, s.user_id, s.starts_at, s.ends_at, s.period, 'scheduled'
      from public.generated_shift(v_id) s
    on conflict (id) do nothing;
    perform 1 from public.shift_overrides o where o.id = v_id for update;
    if not found then
      raise exception 'Plantão não encontrado.' using errcode = 'P0001';
    end if;
  end loop;
end;
$$;

-- Passa o plantão (já travado) para p_to e registra o evento na cadeia. Volta ao dono original = `scheduled`.
create or replace function public.apply_shift_transfer(p_shift text, p_type text, p_to uuid, p_request uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_o public.shift_overrides;
begin
  select * into v_o from public.shift_overrides o where o.id = p_shift for update;
  insert into public.shift_transfers (shift_id, group_id, seq, type, from_user_id, to_user_id, request_id)
  values (p_shift, v_o.group_id,
          coalesce((select max(t.seq) from public.shift_transfers t where t.shift_id = p_shift), 0) + 1,
          p_type, v_o.assigned_user_id, p_to, p_request);
  update public.shift_overrides o
     set assigned_user_id = p_to,
         status = case when p_to = o.original_user_id then 'scheduled' else 'swapped' end,
         updated_at = now()
   where o.id = p_shift;
end;
$$;

-- T-05: plantão iniciado nunca; senão só se faltar MAIS que a antecedência do grupo.
create or replace function public.swap_check_timing(p_group uuid, p_starts timestamptz)
returns void
language plpgsql
stable
set search_path = ''
as $$
declare
  v_hours int;
begin
  if p_starts <= now() then
    raise exception 'Esse plantão já começou.' using errcode = 'P0001';
  end if;
  select g.min_change_notice_hours into v_hours from public.groups g where g.id = p_group;
  v_hours := coalesce(v_hours, 48);
  if p_starts <= now() + make_interval(hours => v_hours) then
    raise exception 'Só dá para mudar um plantão com mais de % h de antecedência.', v_hours using errcode = 'P0001';
  end if;
end;
$$;

-- As duas pessoas ainda são membros ativos do grupo.
create or replace function public.swap_check_members(p_group uuid, p_a uuid, p_b uuid)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if (select count(*) from public.group_members m where m.group_id = p_group and m.user_id in (p_a, p_b)) <> 2 then
    raise exception 'Essa pessoa não faz parte deste grupo.' using errcode = 'P0001';
  end if;
end;
$$;

-- Valida os plantões oferecidos (da pessoa `p_owner`, do grupo, em andamento permitido, com antecedência).
create or replace function public.swap_check_offered(p_offered text[], p_owner uuid, p_group uuid, p_not text)
returns void
language plpgsql
stable
set search_path = ''
as $$
declare
  v_id text;
  v_s record;
begin
  foreach v_id in array p_offered loop
    select * into v_s from public.shift_state(v_id);
    if not found or v_s.group_id <> p_group or v_s.assigned_user_id <> p_owner
       or v_s.status not in ('scheduled', 'swapped') or v_id = p_not then
      raise exception 'Um dos plantões oferecidos não está disponível.' using errcode = 'P0001';
    end if;
    perform public.swap_check_timing(p_group, v_s.starts_at);
  end loop;
end;
$$;

-- Há pedido pendente (de desfazer/devolver, ou qualquer um que parta dele) envolvendo o plantão?
create or replace function public.swap_has_pending(p_shift text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.swap_requests r
    where r.status = 'pending'
      and (r.requester_shift_id = p_shift or (r.kind = 'undo' and p_shift = any (r.offered_shift_ids)))
  );
$$;

-- Marca como expirados os pedidos pendentes cujo plantão já começou. Pode ser chamada por qualquer pessoa logada
-- (só depende do relógio) e agendada no pg_cron na Fase 8.
create or replace function public.expire_swap_requests()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.swap_requests r set status = 'expired', responded_at = now()
   where r.status = 'pending' and r.expires_at <= now();
$$;

-- Mensagem obrigatória (T-04), sem espaços nas pontas.
create or replace function public.swap_clean_message(p_message text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_msg text := btrim(coalesce(p_message, ''));
begin
  if v_msg = '' then
    raise exception 'Escreva uma mensagem para a pessoa.' using errcode = 'P0001';
  end if;
  if char_length(v_msg) > 500 then
    raise exception 'Mensagem muito longa (até 500 letras).' using errcode = 'P0001';
  end if;
  return v_msg;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- RPCs: pedir
-- ---------------------------------------------------------------------------------------------

-- 1. Pede troca: o plantão (meu) para p_target, que cobre uma das datas oferecidas (dele) em troca; vazio = só cobertura.
create or replace function public.request_swap(p_shift text, p_target uuid, p_offered text[], p_message text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_msg text;
  v_sh record;
  v_offered text[] := coalesce(p_offered, '{}'::text[]);
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  v_msg := public.swap_clean_message(p_message);
  if p_target is null or p_target = v_uid then
    raise exception 'Escolha um colega para a troca.' using errcode = 'P0001';
  end if;
  perform public.expire_swap_requests();

  select * into v_sh from public.shift_state(p_shift);
  if not found then
    raise exception 'Plantão não encontrado.' using errcode = 'P0001';
  end if;
  if v_sh.assigned_user_id <> v_uid or v_sh.status not in ('scheduled', 'swapped') then
    raise exception 'Esse plantão não é seu.' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from public.group_members m
    where m.group_id = v_sh.group_id and m.user_id = p_target and m.on_duty
  ) or not public.is_group_member(v_sh.group_id) then
    raise exception 'Essa pessoa não faz plantão neste grupo.' using errcode = 'P0001';
  end if;
  perform public.swap_check_timing(v_sh.group_id, v_sh.starts_at);
  if public.swap_has_pending(p_shift) then
    raise exception 'Esse plantão já tem um pedido pendente.' using errcode = 'P0001';
  end if;
  if cardinality(v_offered) > 31 or (select count(distinct x) from unnest(v_offered) x) <> cardinality(v_offered) then
    raise exception 'Datas oferecidas inválidas.' using errcode = 'P0001';
  end if;
  perform public.swap_check_offered(v_offered, p_target, v_sh.group_id, p_shift);

  insert into public.swap_requests (group_id, kind, requester_id, target_id, requester_shift_id, offered_shift_ids,
                                    message, expires_at)
  values (v_sh.group_id, 'swap', v_uid, p_target, p_shift, v_offered, v_msg, v_sh.starts_at)
  returning id into v_id;
  return v_id;
end;
$$;

-- 2. Pede para desfazer uma troca direta aceita (T-02): os dois plantões voltam a quem tinha antes.
create or replace function public.request_undo(p_swap uuid, p_message text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_msg text;
  v_orig public.swap_requests;
  v_ids text[];
  v_id text;
  v_s record;
  v_last public.shift_transfers;
  v_first timestamptz;
  v_new uuid;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  v_msg := public.swap_clean_message(p_message);
  perform public.expire_swap_requests();

  select * into v_orig from public.swap_requests r
   where r.id = p_swap and r.kind = 'swap' and r.status = 'accepted' and v_uid in (r.requester_id, r.target_id);
  if not found then
    raise exception 'Troca não encontrada.' using errcode = 'P0001';
  end if;
  perform public.swap_check_members(v_orig.group_id, v_orig.requester_id, v_orig.target_id);

  v_ids := array_remove(array[v_orig.requester_shift_id, v_orig.accepted_shift_id], null);
  foreach v_id in array v_ids loop
    select * into v_s from public.shift_state(v_id);
    select * into v_last from public.shift_transfers t where t.shift_id = v_id order by t.seq desc limit 1;
    if not found or v_last.request_id is distinct from v_orig.id or v_s.status not in ('scheduled', 'swapped') then
      raise exception 'Um dos plantões já mudou de mãos; a troca não pode mais ser desfeita.' using errcode = 'P0001';
    end if;
    if public.swap_has_pending(v_id) then
      raise exception 'Já existe um pedido pendente para esse plantão.' using errcode = 'P0001';
    end if;
    v_first := least(coalesce(v_first, v_s.starts_at), v_s.starts_at);
  end loop;
  perform public.swap_check_timing(v_orig.group_id, v_first);

  insert into public.swap_requests (group_id, kind, requester_id, target_id, requester_shift_id, offered_shift_ids,
                                    message, undo_of, expires_at)
  values (v_orig.group_id, 'undo', v_uid,
          case when v_uid = v_orig.requester_id then v_orig.target_id else v_orig.requester_id end,
          v_orig.requester_shift_id,
          case when v_orig.accepted_shift_id is null then '{}'::text[] else array[v_orig.accepted_shift_id] end,
          v_msg, v_orig.id, v_first)
  returning id into v_new;
  return v_new;
end;
$$;

-- 3. Pede de volta um plantão que passou adiante (T-03) a quem está com ele hoje, oferecendo plantões meus.
create or replace function public.request_return(p_shift text, p_offered text[], p_message text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_msg text;
  v_sh record;
  v_offered text[] := coalesce(p_offered, '{}'::text[]);
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  v_msg := public.swap_clean_message(p_message);
  perform public.expire_swap_requests();

  select * into v_sh from public.shift_state(p_shift);
  if not found or not v_sh.has_override or v_sh.status not in ('scheduled', 'swapped') then
    raise exception 'Plantão não encontrado.' using errcode = 'P0001';
  end if;
  if v_sh.assigned_user_id = v_uid then
    raise exception 'Você já está com esse plantão.' using errcode = 'P0001';
  end if;
  -- Só quem já teve o plantão (dono original ou alguém da cadeia) pede de volta.
  if v_sh.original_user_id <> v_uid and not exists (
    select 1 from public.shift_transfers t
    where t.shift_id = p_shift and t.type in ('swap', 'cover', 'undo', 'return') and t.to_user_id = v_uid
  ) then
    raise exception 'Você não faz parte da cadeia desse plantão.' using errcode = 'P0001';
  end if;
  perform public.swap_check_members(v_sh.group_id, v_uid, v_sh.assigned_user_id);
  perform public.swap_check_timing(v_sh.group_id, v_sh.starts_at);
  if public.swap_has_pending(p_shift) then
    raise exception 'Já existe um pedido pendente para esse plantão.' using errcode = 'P0001';
  end if;
  if cardinality(v_offered) > 31 or (select count(distinct x) from unnest(v_offered) x) <> cardinality(v_offered) then
    raise exception 'Datas oferecidas inválidas.' using errcode = 'P0001';
  end if;
  perform public.swap_check_offered(v_offered, v_uid, v_sh.group_id, p_shift);

  insert into public.swap_requests (group_id, kind, requester_id, target_id, requester_shift_id, offered_shift_ids,
                                    message, expires_at)
  values (v_sh.group_id, 'return', v_uid, v_sh.assigned_user_id, p_shift, v_offered, v_msg, v_sh.starts_at)
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Aceitar (UMA transação): trava, revalida tudo, grava overrides + cadeia e invalida os concorrentes
-- ---------------------------------------------------------------------------------------------

-- Troca: o plantão do solicitante vai para o alvo; a data escolhida (do alvo) vai para o solicitante.
create or replace function public.accept_swap_exchange(p_req public.swap_requests, p_accepted text)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_chosen text := p_accepted;
  v_rs record;
  v_ch record;
  v_earliest timestamptz;
begin
  if v_chosen is null and cardinality(p_req.offered_shift_ids) > 0 then
    v_chosen := p_req.offered_shift_ids[1];
  end if;
  if v_chosen is not null and not (v_chosen = any (p_req.offered_shift_ids)) then
    raise exception 'A data escolhida não está entre as oferecidas.' using errcode = 'P0001';
  end if;
  perform public.lock_shift_overrides(array_remove(array[p_req.requester_shift_id, v_chosen], null));

  select * into v_rs from public.shift_state(p_req.requester_shift_id);
  if not found or v_rs.assigned_user_id <> p_req.requester_id or v_rs.status not in ('scheduled', 'swapped') then
    raise exception 'O plantão mudou de mãos; o pedido não vale mais.' using errcode = 'P0001';
  end if;
  v_earliest := v_rs.starts_at;
  if v_chosen is not null then
    select * into v_ch from public.shift_state(v_chosen);
    if not found or v_ch.assigned_user_id <> p_req.target_id or v_ch.status not in ('scheduled', 'swapped')
       or v_ch.group_id <> v_rs.group_id then
      raise exception 'A data escolhida mudou de mãos; escolha outra.' using errcode = 'P0001';
    end if;
    v_earliest := least(v_earliest, v_ch.starts_at);
  end if;

  perform public.swap_check_timing(v_rs.group_id, v_earliest);
  if public.has_shift_overlap(p_req.target_id, v_rs.starts_at, v_rs.ends_at,
                              case when v_chosen is null then '{}'::text[] else array[v_chosen] end) then
    raise exception 'Você já tem plantão nesse horário.' using errcode = 'P0001';
  end if;
  if v_chosen is not null then
    if public.has_shift_overlap(p_req.requester_id, v_ch.starts_at, v_ch.ends_at, array[p_req.requester_shift_id]) then
      raise exception 'Quem pediu já tem plantão no horário da data escolhida.' using errcode = 'P0001';
    end if;
  end if;

  perform public.apply_shift_transfer(p_req.requester_shift_id,
                                      case when v_chosen is null then 'cover' else 'swap' end,
                                      p_req.target_id, p_req.id);
  if v_chosen is not null then
    perform public.apply_shift_transfer(v_chosen, 'swap', p_req.requester_id, p_req.id);
  end if;
  update public.swap_requests r set status = 'accepted', accepted_shift_id = v_chosen, responded_at = now()
   where r.id = p_req.id;
  return array_remove(array[p_req.requester_shift_id, v_chosen], null);
end;
$$;

-- Desfazer: os dois plantões da troca original voltam, de uma vez, a quem tinha antes (evento `undo`).
create or replace function public.accept_swap_undo(p_req public.swap_requests)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_orig public.swap_requests;
  v_ids text[];
  v_id text;
  v_s record;
  v_last public.shift_transfers;
  v_back uuid[] := '{}';
  v_first timestamptz;
  v_i int := 0;
begin
  select * into v_orig from public.swap_requests r where r.id = p_req.undo_of;
  v_ids := array_remove(array[v_orig.requester_shift_id, v_orig.accepted_shift_id], null);
  perform public.lock_shift_overrides(v_ids);

  foreach v_id in array v_ids loop
    select * into v_s from public.shift_state(v_id);
    select * into v_last from public.shift_transfers t where t.shift_id = v_id order by t.seq desc limit 1;
    if not found or v_last.request_id is distinct from v_orig.id or v_s.status not in ('scheduled', 'swapped')
       or v_s.assigned_user_id <> v_last.to_user_id then
      raise exception 'Um dos plantões já mudou de mãos; a troca não pode mais ser desfeita.' using errcode = 'P0001';
    end if;
    v_back := v_back || v_last.from_user_id;
    v_first := least(coalesce(v_first, v_s.starts_at), v_s.starts_at);
  end loop;
  perform public.swap_check_timing(v_orig.group_id, v_first);

  foreach v_id in array v_ids loop
    v_i := v_i + 1;
    select * into v_s from public.shift_state(v_id);
    if public.has_shift_overlap(v_back[v_i], v_s.starts_at, v_s.ends_at, v_ids) then
      raise exception 'A pessoa que recebe o plantão de volta já tem plantão nesse horário.' using errcode = 'P0001';
    end if;
  end loop;

  v_i := 0;
  foreach v_id in array v_ids loop
    v_i := v_i + 1;
    perform public.apply_shift_transfer(v_id, 'undo', v_back[v_i], p_req.id);
  end loop;
  update public.swap_requests r set status = 'accepted', responded_at = now() where r.id = p_req.id;
  return v_ids;
end;
$$;

-- Devolver: só o plantão pedido volta ao solicitante (`return`); a contrapartida escolhida passa a quem aceitou.
create or replace function public.accept_swap_return(p_req public.swap_requests, p_accepted text)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_chosen text := p_accepted;
  v_rs record;
  v_ch record;
  v_earliest timestamptz;
begin
  if v_chosen is null and cardinality(p_req.offered_shift_ids) > 0 then
    v_chosen := p_req.offered_shift_ids[1];
  end if;
  if v_chosen is not null and not (v_chosen = any (p_req.offered_shift_ids)) then
    raise exception 'A data escolhida não está entre as oferecidas.' using errcode = 'P0001';
  end if;
  perform public.lock_shift_overrides(array_remove(array[p_req.requester_shift_id, v_chosen], null));

  select * into v_rs from public.shift_state(p_req.requester_shift_id);
  if not found or v_rs.assigned_user_id <> p_req.target_id or v_rs.status not in ('scheduled', 'swapped') then
    raise exception 'O plantão mudou de mãos; o pedido não vale mais.' using errcode = 'P0001';
  end if;
  v_earliest := v_rs.starts_at;
  if v_chosen is not null then
    select * into v_ch from public.shift_state(v_chosen);
    if not found or v_ch.assigned_user_id <> p_req.requester_id or v_ch.status not in ('scheduled', 'swapped')
       or v_ch.group_id <> v_rs.group_id then
      raise exception 'A data escolhida mudou de mãos; escolha outra.' using errcode = 'P0001';
    end if;
    v_earliest := least(v_earliest, v_ch.starts_at);
  end if;

  perform public.swap_check_timing(v_rs.group_id, v_earliest);
  if public.has_shift_overlap(p_req.requester_id, v_rs.starts_at, v_rs.ends_at,
                              case when v_chosen is null then '{}'::text[] else array[v_chosen] end) then
    raise exception 'Quem pediu já tem plantão nesse horário.' using errcode = 'P0001';
  end if;
  if v_chosen is not null then
    if public.has_shift_overlap(p_req.target_id, v_ch.starts_at, v_ch.ends_at, array[p_req.requester_shift_id]) then
      raise exception 'Você já tem plantão no horário da data escolhida.' using errcode = 'P0001';
    end if;
  end if;

  perform public.apply_shift_transfer(p_req.requester_shift_id, 'return', p_req.requester_id, p_req.id);
  if v_chosen is not null then
    perform public.apply_shift_transfer(v_chosen, 'swap', p_req.target_id, p_req.id);
  end if;
  update public.swap_requests r set status = 'accepted', accepted_shift_id = v_chosen, responded_at = now()
   where r.id = p_req.id;
  return array_remove(array[p_req.requester_shift_id, v_chosen], null);
end;
$$;

-- 4. O alvo aceita (troca e devolução: escolhendo uma das datas oferecidas; sem datas = só cobertura).
create or replace function public.accept_swap(p_swap uuid, p_accepted text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_req public.swap_requests;
  v_moved text[];
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  perform public.expire_swap_requests();

  select * into v_req from public.swap_requests r where r.id = p_swap and r.target_id = v_uid for update;
  if not found then
    raise exception 'Pedido não encontrado.' using errcode = 'P0001';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'Pedido não está mais pendente.' using errcode = 'P0001';
  end if;
  perform public.swap_check_members(v_req.group_id, v_req.requester_id, v_req.target_id);

  v_moved := case v_req.kind
    when 'swap' then public.accept_swap_exchange(v_req, p_accepted)
    when 'undo' then public.accept_swap_undo(v_req)
    else public.accept_swap_return(v_req, p_accepted)
  end;

  -- Os outros pedidos pendentes que envolvem esses plantões não valem mais.
  update public.swap_requests r set status = 'expired', responded_at = now()
   where r.status = 'pending' and r.id <> p_swap
     and (r.requester_shift_id = any (v_moved) or r.offered_shift_ids && v_moved);
end;
$$;

-- 5. O alvo recusa.
create or replace function public.reject_swap(p_swap uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_req public.swap_requests;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  perform public.expire_swap_requests();
  select * into v_req from public.swap_requests r where r.id = p_swap and r.target_id = v_uid for update;
  if not found then
    raise exception 'Pedido não encontrado.' using errcode = 'P0001';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'Pedido não está mais pendente.' using errcode = 'P0001';
  end if;
  update public.swap_requests r set status = 'rejected', responded_at = now() where r.id = p_swap;
end;
$$;

-- 6. Quem pediu cancela.
create or replace function public.cancel_swap(p_swap uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_req public.swap_requests;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  perform public.expire_swap_requests();
  select * into v_req from public.swap_requests r where r.id = p_swap and r.requester_id = v_uid for update;
  if not found then
    raise exception 'Pedido não encontrado.' using errcode = 'P0001';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'Pedido não está mais pendente.' using errcode = 'P0001';
  end if;
  update public.swap_requests r set status = 'cancelled', responded_at = now() where r.id = p_swap;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Permissões de execução: helpers só para o dono da função; RPCs para authenticated (anon nunca)
-- ---------------------------------------------------------------------------------------------

revoke execute on function public.pattern_starts(public.schedule_patterns, timestamptz, timestamptz)
  from public, anon, authenticated;
revoke execute on function public.generated_shift(text) from public, anon, authenticated;
revoke execute on function public.shift_state(text) from public, anon, authenticated;
revoke execute on function public.user_shifts_between(uuid, timestamptz, timestamptz) from public, anon, authenticated;
revoke execute on function public.has_shift_overlap(uuid, timestamptz, timestamptz, text[])
  from public, anon, authenticated;
revoke execute on function public.lock_shift_overrides(text[]) from public, anon, authenticated;
revoke execute on function public.apply_shift_transfer(text, text, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.swap_check_timing(uuid, timestamptz) from public, anon, authenticated;
revoke execute on function public.swap_check_members(uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.swap_check_offered(text[], uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.swap_has_pending(text) from public, anon, authenticated;
revoke execute on function public.swap_clean_message(text) from public, anon, authenticated;
revoke execute on function public.accept_swap_exchange(public.swap_requests, text) from public, anon, authenticated;
revoke execute on function public.accept_swap_undo(public.swap_requests) from public, anon, authenticated;
revoke execute on function public.accept_swap_return(public.swap_requests, text) from public, anon, authenticated;

revoke execute on function public.in_shift_chain(text) from public, anon;
revoke execute on function public.expire_swap_requests() from public, anon;
revoke execute on function public.request_swap(text, uuid, text[], text) from public, anon;
revoke execute on function public.request_undo(uuid, text) from public, anon;
revoke execute on function public.request_return(text, text[], text) from public, anon;
revoke execute on function public.accept_swap(uuid, text) from public, anon;
revoke execute on function public.reject_swap(uuid) from public, anon;
revoke execute on function public.cancel_swap(uuid) from public, anon;

grant execute on function public.in_shift_chain(text) to authenticated;
grant execute on function public.expire_swap_requests() to authenticated;
grant execute on function public.request_swap(text, uuid, text[], text) to authenticated;
grant execute on function public.request_undo(uuid, text) to authenticated;
grant execute on function public.request_return(text, text[], text) to authenticated;
grant execute on function public.accept_swap(uuid, text) to authenticated;
grant execute on function public.reject_swap(uuid) to authenticated;
grant execute on function public.cancel_swap(uuid) to authenticated;
