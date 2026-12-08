-- Ações rápidas da escala pessoal (P-09, V-08, A-23): férias (folga em vários plantões de uma vez) e plantão extra
-- pessoal (avulso, registrado pela própria pessoa). Tudo direto, sem pedido nem aprovação, e só o dono vê.
-- Nada aqui altera migrations já aplicadas: usa `set_personal_day_off`, `personal_group_of`, `extra_slot_range`,
-- `has_shift_overlap` e a GUC `app.personal_rpc` de 20261214000000_personal_schedule.sql.

-- ---------------------------------------------------------------------------------------------
-- 1. Férias: liga ou desliga a folga direta em vários plantões numa transação só (tudo ou nada).
-- ---------------------------------------------------------------------------------------------
create or replace function public.set_personal_days_off(p_shifts text[], p_on boolean)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_shift text;
  v_count int := 0;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  if p_shifts is null or cardinality(p_shifts) = 0 then
    raise exception 'Escolha pelo menos um plantão.' using errcode = 'P0001';
  end if;
  if cardinality(p_shifts) > 200 then
    raise exception 'Plantões demais de uma vez. Escolha um período menor.' using errcode = 'P0001';
  end if;
  foreach v_shift in array (select array_agg(distinct x) from unnest(p_shifts) x) loop
    perform public.set_personal_day_off(v_shift, p_on);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke execute on function public.set_personal_days_off(text[], boolean) from public, anon;
grant execute on function public.set_personal_days_off(text[], boolean) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 2. Plantão extra pessoal: um plantão avulso que a pessoa registra numa escala pessoal (dia, turno e, se quiser,
--    horário de início e duração). Gravado como extra já aceito (1 vaga) do grupo pessoal, como o plantão recebido
--    numa troca pessoal: conta na sobreposição (P-05) e nos lembretes. Sem pedido, sem aprovação, só o dono vê.
--    `p_slot` = {date: 'YYYY-MM-DD', period: 'day'|'night', startTime?: 'HH:MM', hours?: 1..24}.
-- ---------------------------------------------------------------------------------------------
create or replace function public.add_personal_extra(p_group uuid, p_slot jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  g public.groups;
  v_date date;
  v_period text;
  v_time text;
  v_hours int;
  v_start timestamptz;
  v_end timestamptz;
  v_extra uuid;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  g := public.personal_group_of(v_uid, p_group);
  if p_slot is null or jsonb_typeof(p_slot) <> 'object' then
    raise exception 'Escolha o dia e o turno do extra.' using errcode = 'P0001';
  end if;
  begin
    v_date := (p_slot ->> 'date')::date;
  exception when others then
    raise exception 'Escolha o dia do extra.' using errcode = 'P0001';
  end;
  v_period := p_slot ->> 'period';
  if v_date is null or v_period is null or v_period not in ('day', 'night') then
    raise exception 'Escolha o dia e o turno do extra.' using errcode = 'P0001';
  end if;
  if v_date < (now() at time zone g.timezone)::date - 60 or v_date > (now() at time zone g.timezone)::date + 366 then
    raise exception 'Escolha um dia entre 60 dias atrás e um ano para a frente.' using errcode = 'P0001';
  end if;

  v_time := p_slot ->> 'startTime';
  if v_time is null then
    select r.starts_at, r.ends_at into v_start, v_end from public.extra_slot_range(p_group, v_date, v_period) r;
  else
    if v_time !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
      raise exception 'Horário de início inválido.' using errcode = 'P0001';
    end if;
    if jsonb_typeof(p_slot -> 'hours') is distinct from 'number'
       or (p_slot ->> 'hours')::numeric <> round((p_slot ->> 'hours')::numeric)
       or (p_slot ->> 'hours')::int not between 1 and 24 then
      raise exception 'A duração do extra deve ficar entre 1 e 24 horas.' using errcode = 'P0001';
    end if;
    v_hours := (p_slot ->> 'hours')::int;
    v_start := (v_date + v_time::time) at time zone g.timezone;
    v_end := v_start + make_interval(hours => v_hours);
  end if;

  if public.has_shift_overlap(v_uid, v_start, v_end, '{}'::text[]) then
    raise exception 'Você já tem plantão nesse horário. Ninguém fica em dois plantões ao mesmo tempo.'
      using errcode = 'P0001';
  end if;

  perform set_config('app.personal_rpc', 'on', true);
  insert into public.extra_shifts (group_id, date, period, starts_at, ends_at, slots, status, created_by)
  values (p_group, v_date, v_period, v_start, v_end, 1, 'filled', v_uid)
  returning id into v_extra;
  insert into public.extra_assignments (extra_id, user_id, group_id, status, responded_at)
  values (v_extra, v_uid, p_group, 'accepted', now());
  perform set_config('app.personal_rpc', 'off', true);
  return v_extra;
end;
$$;

-- 3. Desfaz o extra pessoal. O plantão recebido numa troca pessoal não sai por aqui (desfaça a troca).
create or replace function public.remove_personal_extra(p_extra uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_group uuid;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  select e.group_id into v_group
    from public.extra_shifts e
    join public.groups g on g.id = e.group_id and g.kind = 'personal' and g.created_by = v_uid
   where e.id = p_extra
   for update of e;
  if not found then
    raise exception 'Extra não encontrado.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.personal_swaps s where s.received_extra_id = p_extra) then
    raise exception 'Esse plantão veio de uma troca. Desfaça a troca para tirá-lo.' using errcode = 'P0001';
  end if;
  delete from public.extra_shifts e where e.id = p_extra;
end;
$$;

revoke execute on function public.add_personal_extra(uuid, jsonb) from public, anon;
revoke execute on function public.remove_personal_extra(uuid) from public, anon;
grant execute on function public.add_personal_extra(uuid, jsonb) to authenticated;
grant execute on function public.remove_personal_extra(uuid) to authenticated;
