-- Trocar a regra apaga os plantões futuros da regra antiga que só tinham status (P-02, A-14). Roda com: npx supabase test db
-- A = Ana (dona da escala pessoal P1: 07h–19h em D-2, D, D+2, D+4...), B = Beto (sem relação).
-- Datas relativas a hoje (America/Sao_Paulo): D+n = n dias depois de hoje.
begin;

select plan(6);

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.email,
       json_build_object('full_name', u.email)::jsonb, now(), now()
from (values
  ('11111111-1111-1111-1111-111111111111', 'ana@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'beto@example.test')
) as u(id, email);

create function pg_temp.act(u text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true)
$$;
create function pg_temp.at(p_days int, p_time text) returns timestamptz language sql as $$
  select (date_trunc('day', now() at time zone 'America/Sao_Paulo') + make_interval(days => p_days) + p_time::interval)
         at time zone 'America/Sao_Paulo'
$$;
create function pg_temp.d(p_days int) returns date language sql as $$
  select (now() at time zone 'America/Sao_Paulo')::date + p_days $$;
create function pg_temp.pat(p_days int, p_time text) returns jsonb language sql as $$
  select jsonb_build_object('kind', 'cycle', 'startTime', p_time, 'anchorStart', pg_temp.at(p_days, p_time),
                            'dutyHours', 12, 'cycleHours', 48, 'label', '12x36')
$$;
create function pg_temp.k(p_key text) returns text language sql as $$ select current_setting('t.' || p_key) $$;
create function pg_temp.s1(p_days int) returns text language sql as $$
  select 'sh_' || pg_temp.k('pat1') || '_' || to_char(pg_temp.at(p_days, '07:00') at time zone 'America/Sao_Paulo', 'YYYYMMDDHH24')
$$;
create function pg_temp.ana() returns text language sql as $$ select '11111111-1111-1111-1111-111111111111' $$;
create function pg_temp.beto() returns text language sql as $$ select '22222222-2222-2222-2222-222222222222' $$;
create function pg_temp.status_of(p_shift text) returns text language sql security definer as $$
  select o.status from public.shift_overrides o where o.id = p_shift $$;
create function pg_temp.vacations_of(p_uid text) returns int language sql security definer as $$
  select count(*)::int from public.personal_vacations v where v.user_id = p_uid::uuid $$;

set local role authenticated;

select pg_temp.act(pg_temp.ana());
create function pg_temp.old_overrides() returns int language sql security definer as $$
  select count(*)::int from public.shift_overrides o where o.pattern_id = pg_temp.k('pat1')::uuid $$;
create function pg_temp.exists_override(p_shift text) returns boolean language sql security definer as $$
  select exists (select 1 from public.shift_overrides o where o.id = p_shift) $$;

set local role authenticated;

select pg_temp.act(pg_temp.ana());
select set_config('t.p1r', public.create_personal_schedule('Hospital X', 'teal', pg_temp.pat(-2, '07:00'))::text, true);
select set_config('t.p1', pg_temp.k('p1r')::jsonb ->> 'groupId', true);
select set_config('t.pat1', pg_temp.k('p1r')::jsonb ->> 'patternId', true);

-- Plantões futuros: folga (s1(4)), folga desfeita (s1(8)) e troca pessoal (s1(6)).
select public.set_personal_day_off(pg_temp.s1(4), true);
select public.set_personal_day_off(pg_temp.s1(8), true);
select public.set_personal_day_off(pg_temp.s1(8), false);
insert into public.personal_contacts (name, color, icon) values ('Marta', 'rose', 'heart');
select public.register_personal_swap(pg_temp.s1(6), (select id from public.personal_contacts limit 1), null,
  jsonb_build_object('date', pg_temp.d(7), 'period', 'day'));
select is(pg_temp.old_overrides(), 3, 'antes: três plantões futuros gravados na regra antiga');

-- Troca a regra.
select public.set_personal_schedule(pg_temp.k('p1')::uuid, pg_temp.pat(1, '19:00'));
select is(pg_temp.exists_override(pg_temp.s1(4)), false, 'trocar a regra apaga o futuro que só tinha folga');
select is(pg_temp.exists_override(pg_temp.s1(8)), false, 'trocar a regra apaga o futuro com folga desfeita');
select is(pg_temp.exists_override(pg_temp.s1(6)), true, 'o plantão de uma troca pessoal fica (tem história)');

-- Encerrar também limpa.
select public.set_personal_day_off(
  'sh_' || (select id from public.schedule_patterns where group_id = pg_temp.k('p1')::uuid and active)::text || '_'
    || to_char(pg_temp.at(3, '19:00') at time zone 'America/Sao_Paulo', 'YYYYMMDDHH24'), true);
select is((select count(*)::int from public.shift_overrides o join public.schedule_patterns sp on sp.id = o.pattern_id
            where sp.active), 1, 'a folga na regra nova fica gravada');
select public.end_personal_schedule(pg_temp.k('p1')::uuid);
select is((select count(*)::int from public.shift_overrides o join public.schedule_patterns sp on sp.id = o.pattern_id
            where sp.group_id = pg_temp.k('p1')::uuid and o.starts_at > now() and o.status = 'day_off'), 0,
  'encerrar a escala apaga a folga futura da regra encerrada');

select * from finish();
rollback;
