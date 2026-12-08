-- Ações rápidas da escala pessoal (P-09, V-08, A-23): férias e plantão extra pessoal. Roda com: npx supabase test db
-- A = Ana (dona da escala pessoal; também no Grupo Um), B = Beto (sem relação), C = Carla (gerente do Grupo Um).
-- Datas relativas a hoje (America/Sao_Paulo): D+n = n dias depois de hoje.
--   P1 "Hospital X" (Ana): 07h–19h em D-2, D, D+2, D+4...      Grupo Um, Ana (equipe): 19h–07h em D+1, D+3, D+5...
begin;

select plan(28);

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.email,
       json_build_object('full_name', u.email)::jsonb, now(), now()
from (values
  ('11111111-1111-1111-1111-111111111111', 'ana@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'beto@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'carla@example.test')
) as u(id, email);

create function pg_temp.act(u text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true)
$$;
create function pg_temp.at(p_days int, p_time text) returns timestamptz language sql as $$
  select (date_trunc('day', now() at time zone 'America/Sao_Paulo') + make_interval(days => p_days) + p_time::interval)
         at time zone 'America/Sao_Paulo'
$$;
create function pg_temp.day(p_days int) returns text language sql as $$
  select to_char((now() at time zone 'America/Sao_Paulo')::date + p_days, 'YYYY-MM-DD') $$;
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
create function pg_temp.carla() returns text language sql as $$ select '33333333-3333-3333-3333-333333333333' $$;
create function pg_temp.status_of(p_shift text) returns text language sql security definer as $$
  select o.status from public.shift_overrides o where o.id = p_shift $$;
create function pg_temp.overlap(p_from timestamptz, p_to timestamptz) returns boolean language sql security definer as $$
  select public.has_shift_overlap(pg_temp.ana()::uuid, p_from, p_to, '{}'::text[]) $$;
create function pg_temp.extra_span(p_extra uuid) returns text language sql security definer as $$
  select to_char(e.starts_at at time zone 'America/Sao_Paulo', 'HH24:MI') || '+' ||
         extract(epoch from e.ends_at - e.starts_at)::int / 3600
    from public.extra_shifts e where e.id = p_extra $$;
create function pg_temp.received_of(p_swap uuid) returns uuid language sql security definer as $$
  select s.received_extra_id from public.personal_swaps s where s.id = p_swap $$;
create function pg_temp.slot(p_days int, p_period text) returns jsonb language sql as $$
  select jsonb_build_object('date', pg_temp.day(p_days), 'period', p_period) $$;

set local role authenticated;

-- Preparação: Carla gerencia o Grupo Um; Ana entra com escala de equipe (19h em D+1, D+3...) e cria P1 (07h em D-2, D, D+2...).
select pg_temp.act(pg_temp.carla());
select set_config('t.g1', public.create_group('Grupo Um', '07:00', '19:00', 1, 1)::text, true);
select set_config('t.code1', (select invite_code from public.groups where id = pg_temp.k('g1')::uuid), true);
select pg_temp.act(pg_temp.ana());
select set_config('t.jr', public.request_join(pg_temp.k('code1'), pg_temp.pat(1, '19:00'))::text, true);
select pg_temp.act(pg_temp.carla());
select public.decide_join_request(pg_temp.k('jr')::uuid, true);
select pg_temp.act(pg_temp.ana());
select set_config('t.p1r', public.create_personal_schedule('Hospital X', 'teal', pg_temp.pat(-2, '07:00'))::text, true);
select set_config('t.p1', pg_temp.k('p1r')::jsonb ->> 'groupId', true);
select set_config('t.pat1', pg_temp.k('p1r')::jsonb ->> 'patternId', true);

-- ---------------------------------------------------------------------------------------------
-- Férias: set_personal_days_off
-- ---------------------------------------------------------------------------------------------
select is(public.set_personal_days_off(array[pg_temp.s1(2), pg_temp.s1(4), pg_temp.s1(4)], true), 2,
  'férias: marca cada plantão uma vez (ids repetidos contam uma vez)');
select is(pg_temp.status_of(pg_temp.s1(2)) || '/' || pg_temp.status_of(pg_temp.s1(4)), 'day_off/day_off',
  'férias: os plantões viram folga');
select is(public.set_personal_days_off(array[pg_temp.s1(2)], true), 1, 'férias: marcar de novo não dá erro');
select throws_ok(
  $$ select public.set_personal_days_off(array[pg_temp.s1(6), pg_temp.s1(-2)], true) $$,
  'P0001', 'Esse plantão já começou. Use falta ou atestado.',
  'férias: um plantão que já começou recusa o lote');
select is(pg_temp.status_of(pg_temp.s1(6)), null, 'férias: tudo ou nada (o outro do lote não virou folga)');
select is(public.set_personal_days_off(array[pg_temp.s1(2), pg_temp.s1(4)], false), 2, 'férias: desfaz em lote');
select is(pg_temp.status_of(pg_temp.s1(2)), 'scheduled', 'férias: o plantão volta');
select throws_ok($$ select public.set_personal_days_off('{}'::text[], true) $$,
  'P0001', 'Escolha pelo menos um plantão.', 'férias: lista vazia recusa');
select throws_ok(
  $$ select public.set_personal_days_off(array(select 'x' || g from generate_series(1, 201) g), true) $$,
  'P0001', 'Plantões demais de uma vez. Escolha um período menor.', 'férias: limite de 200 plantões');
select pg_temp.act(pg_temp.beto());
select throws_ok($$ select public.set_personal_days_off(array[pg_temp.s1(2)], true) $$,
  'P0001', 'Plantão não encontrado.', 'férias: outra pessoa não mexe na escala de Ana');
select pg_temp.act(pg_temp.ana());

-- ---------------------------------------------------------------------------------------------
-- Extra pessoal: add_personal_extra / remove_personal_extra
-- ---------------------------------------------------------------------------------------------
select set_config('t.ex1', public.add_personal_extra(pg_temp.k('p1')::uuid, pg_temp.slot(3, 'day'))::text, true);
select is(pg_temp.extra_span(pg_temp.k('ex1')::uuid), '07:00+12', 'extra: sem horário usa o turno da escala (07h, 12h)');
select ok(pg_temp.overlap(pg_temp.at(3, '08:00'), pg_temp.at(3, '09:00')), 'extra: conta na sobreposição (P-05)');
select throws_ok($$ select public.add_personal_extra(pg_temp.k('p1')::uuid, pg_temp.slot(3, 'day')) $$,
  'P0001', 'Você já tem plantão nesse horário. Ninguém fica em dois plantões ao mesmo tempo.',
  'extra: não bate com outro extra');
select throws_ok($$ select public.add_personal_extra(pg_temp.k('p1')::uuid, pg_temp.slot(1, 'night')) $$,
  'P0001', 'Você já tem plantão nesse horário. Ninguém fica em dois plantões ao mesmo tempo.',
  'extra: não bate com plantão do grupo de equipe');
select set_config('t.ex2', public.add_personal_extra(pg_temp.k('p1')::uuid,
  pg_temp.slot(5, 'day') || '{"startTime": "08:00", "hours": 6}'::jsonb)::text, true);
select is(pg_temp.extra_span(pg_temp.k('ex2')::uuid), '08:00+6', 'extra: horário e duração livres');
select throws_ok($$ select public.add_personal_extra(pg_temp.k('p1')::uuid,
  pg_temp.slot(9, 'day') || '{"startTime": "08:00", "hours": 30}'::jsonb) $$,
  'P0001', 'A duração do extra deve ficar entre 1 e 24 horas.', 'extra: duração fora do limite');
select throws_ok($$ select public.add_personal_extra(pg_temp.k('p1')::uuid,
  pg_temp.slot(9, 'day') || '{"startTime": "25:00", "hours": 6}'::jsonb) $$,
  'P0001', 'Horário de início inválido.', 'extra: horário inválido');
select throws_ok($$ select public.add_personal_extra(pg_temp.k('p1')::uuid, '{"date": "2026-13-45", "period": "day"}') $$,
  'P0001', 'Escolha o dia do extra.', 'extra: data inválida');
select throws_ok($$ select public.add_personal_extra(pg_temp.k('p1')::uuid, pg_temp.slot(500, 'day')) $$,
  'P0001', 'Escolha um dia entre 60 dias atrás e um ano para a frente.', 'extra: longe demais');
select throws_ok($$ select public.add_personal_extra(pg_temp.k('g1')::uuid, pg_temp.slot(9, 'day')) $$,
  'P0001', 'Escala pessoal não encontrada.', 'extra: não vale em grupo de equipe');
select pg_temp.act(pg_temp.beto());
select throws_ok($$ select public.add_personal_extra(pg_temp.k('p1')::uuid, pg_temp.slot(9, 'day')) $$,
  'P0001', 'Escala pessoal não encontrada.', 'extra: outra pessoa não registra na escala de Ana');
select throws_ok($$ select public.remove_personal_extra(pg_temp.k('ex1')::uuid) $$,
  'P0001', 'Extra não encontrado.', 'extra: outra pessoa não tira o extra de Ana');
select pg_temp.act(pg_temp.ana());
select lives_ok($$ select public.remove_personal_extra(pg_temp.k('ex1')::uuid) $$, 'extra: a dona tira o extra');
select ok(not pg_temp.overlap(pg_temp.at(3, '08:00'), pg_temp.at(3, '09:00')), 'extra: tirado, o horário fica livre');
insert into public.personal_contacts (name) values ('Beto');
select set_config('t.sw', public.register_personal_swap(pg_temp.s1(6),
  (select id from public.personal_contacts limit 1), null, pg_temp.slot(7, 'day'))::text, true);
select throws_ok(
  format('select public.remove_personal_extra(%L::uuid)', pg_temp.received_of(pg_temp.k('sw')::uuid)),
  'P0001', 'Esse plantão veio de uma troca. Desfaça a troca para tirá-lo.', 'extra: o recebido em troca não sai por aqui');

-- ---------------------------------------------------------------------------------------------
-- Permissões
-- ---------------------------------------------------------------------------------------------
reset role;
set local role anon;
select throws_ok($$ select public.set_personal_days_off(array['x'], true) $$,
  '42501', null, 'anon não executa set_personal_days_off');
select throws_ok($$ select public.add_personal_extra(gen_random_uuid(), '{}') $$,
  '42501', null, 'anon não executa add_personal_extra');
select throws_ok($$ select public.remove_personal_extra(gen_random_uuid()) $$,
  '42501', null, 'anon não executa remove_personal_extra');
reset role;

select * from finish();
rollback;
