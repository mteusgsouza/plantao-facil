-- Turno de quem começa um pouco antes do horário do grupo (P-01). Roda com: npx supabase test db
-- A = Ana, com duas escalas pessoais (turnos padrão 07h/19h): P1 06h30–18h30 e P2 18h30–06h30, a partir de D+1.
begin;

select plan(17);

select is(public.period_at(t.start::time, '07:00', '19:00'), t.period, t.start || ' num grupo 07h/19h')
  from (values ('05:00', 'day'), ('06:30', 'day'), ('07:00', 'day'), ('13:00', 'day'), ('16:59', 'day'),
               ('17:00', 'night'), ('18:30', 'night'), ('19:00', 'night'), ('00:00', 'night'), ('04:59', 'night'))
       as t(start, period);
select is(public.period_at('17:30', '06:00', '18:00'), 'night', 'segue os turnos do grupo (06h/18h)');
select is(public.period_at('17:30', '08:00', '20:00'), 'day', 'segue os turnos do grupo (08h/20h)');

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'authenticated', 'authenticated',
        'ana@example.test', '{"full_name": "Ana"}', now(), now());

create function pg_temp.at(p_days int, p_time text) returns timestamptz language sql as $$
  select (date_trunc('day', now() at time zone 'America/Sao_Paulo') + make_interval(days => p_days) + p_time::interval)
         at time zone 'America/Sao_Paulo'
$$;
create function pg_temp.pat(p_time text) returns jsonb language sql as $$
  select jsonb_build_object('kind', 'cycle', 'startTime', p_time, 'anchorStart', pg_temp.at(1, p_time),
                            'dutyHours', 12, 'cycleHours', 48, 'label', '12x36')
$$;
create function pg_temp.sid(p_pat text, p_days int, p_time text) returns text language sql as $$
  select 'sh_' || p_pat || '_' || to_char(pg_temp.at(p_days, p_time) at time zone 'America/Sao_Paulo', 'YYYYMMDDHH24')
$$;
create function pg_temp.period_of(p_shift text) returns text language sql security definer as $$
  select o.period from public.shift_overrides o where o.id = p_shift $$;

select set_config('request.jwt.claims',
  '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}', true);
set local role authenticated;
select set_config('t.pd', public.create_personal_schedule('Dia', 'teal', pg_temp.pat('06:30'))::jsonb ->> 'patternId', true);
select set_config('t.pn', public.create_personal_schedule('Noite', 'rose', pg_temp.pat('18:30'))::jsonb ->> 'patternId', true);
select public.set_personal_day_off(pg_temp.sid(current_setting('t.pd'), 3, '06:30'), true);
select public.set_personal_day_off(pg_temp.sid(current_setting('t.pn'), 3, '18:30'), true);
select is(pg_temp.period_of(pg_temp.sid(current_setting('t.pd'), 3, '06:30')), 'day', 'plantão gravado das 06h30 é diurno');
select is(pg_temp.period_of(pg_temp.sid(current_setting('t.pn'), 3, '18:30')), 'night', 'plantão gravado das 18h30 é noturno');

reset role;
select is((select array_agg(distinct s.period) from public.notif_user_shifts('11111111-1111-1111-1111-111111111111',
            pg_temp.at(1, '00:00'), pg_temp.at(8, '00:00')) s
            where (s.starts_at at time zone s.tz)::time = '06:30'), array['day'], 'lembretes: 06h30 é diurno');
select is((select array_agg(distinct s.period) from public.notif_user_shifts('11111111-1111-1111-1111-111111111111',
            pg_temp.at(1, '00:00'), pg_temp.at(8, '00:00')) s
            where (s.starts_at at time zone s.tz)::time = '18:30'), array['night'], 'lembretes: 18h30 é noturno');
select isnt((select c.send_at from public.reminder_candidates(interval '3 days') c
              where c.shift_id = pg_temp.sid(current_setting('t.pd'), 1, '06:30')), null,
  'o plantão das 06h30 tem lembrete');

select * from finish();
rollback;
