-- Turno de quem começa um pouco antes do horário do grupo (P-01; pedido do usuário em 2027-01-01).
-- Antes: day_start <= início < night_start => diurno. Com os turnos 07h/19h, um plantão 06h30–18h30 virava noturno e um
-- 18h30–06h30 virava diurno (ícone, rótulo e lembrete errados: o de 06h30 nunca era avisado). Agora quem começa até 2h
-- antes do turno já é daquele turno. Mesma conta de `periodAt` no app (`src/lib/schedule/generate.ts`).

create or replace function public.period_at(p_time time, p_day_start time, p_night_start time)
returns text
language sql
immutable
set search_path = ''
as $$
  with m as (
    select (extract(epoch from p_time) / 60)::int as t,
           (extract(epoch from p_day_start) / 60)::int as d,
           (extract(epoch from p_night_start) / 60)::int as n
  )
  select case when mod(m.t + 120 - m.d + 1440, 1440) < mod(m.n - m.d + 1440, 1440) then 'day' else 'night' end from m;
$$;

comment on function public.period_at(time, time, time) is
  'Turno (day/night) de um início: até 2h antes do turno já conta como ele (P-01).';

revoke execute on function public.period_at(time, time, time) from public, anon, authenticated;

-- Só muda o cálculo de `period`; o resto é igual a 20261206000000_swaps.sql.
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
           public.period_at((v_start at time zone v_g.timezone)::time, v_g.day_start, v_g.night_start);
end;
$$;

-- Só muda o cálculo de `period`; o resto é igual a 20261209010000_notification_events.sql.
create or replace function public.notif_user_shifts(p_user uuid, p_from timestamptz, p_to timestamptz)
returns table (
  shift_id text, group_id uuid, starts_at timestamptz, ends_at timestamptz, period text, is_extra boolean, tz text
)
language sql
stable
set search_path = ''
as $$
  select gen.id, gen.group_id, gen.starts_at, gen.ends_at, gen.period, false, gen.tz
    from (
      select 'sh_' || sp.id::text || '_' || to_char(st at time zone g.timezone, 'YYYYMMDDHH24') as id,
             sp.group_id, st as starts_at,
             st + make_interval(secs => sp.duty_hours * 3600) as ends_at,
             public.period_at((st at time zone g.timezone)::time, g.day_start, g.night_start) as period,
             g.timezone as tz
        from public.schedule_patterns sp
        join public.groups g on g.id = sp.group_id
        cross join lateral public.pattern_starts(sp, p_from - interval '48 hours', p_to) st
       where sp.user_id = p_user and (sp.active or st < sp.ended_at)
    ) gen
   where gen.ends_at > p_from and gen.starts_at < p_to
     and not exists (select 1 from public.shift_overrides o where o.id = gen.id)
  union all
  select o.id, o.group_id, o.starts_at, o.ends_at, o.period, false, g.timezone
    from public.shift_overrides o
    join public.groups g on g.id = o.group_id
   where o.assigned_user_id = p_user and o.status in ('scheduled', 'swapped')
     and o.starts_at < p_to and o.ends_at > p_from
  union all
  select 'rx_' || e.id::text || '_' || a.user_id::text, e.group_id, e.starts_at, e.ends_at, e.period, true, g.timezone
    from public.extra_assignments a
    join public.extra_shifts e on e.id = a.extra_id
    join public.groups g on g.id = e.group_id
   where a.user_id = p_user and a.status = 'accepted' and e.status <> 'cancelled'
     and e.starts_at < p_to and e.ends_at > p_from;
$$;

-- Plantões já gravados (troca, folga, falta) com o turno da conta antiga.
update public.shift_overrides o
   set period = public.period_at((o.starts_at at time zone g.timezone)::time, g.day_start, g.night_start)
  from public.groups g
 where g.id = o.group_id
   and o.period <> public.period_at((o.starts_at at time zone g.timezone)::time, g.day_start, g.night_start);
