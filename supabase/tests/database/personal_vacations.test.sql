-- Períodos de férias da escala pessoal (P-09, V-08). Roda com: npx supabase test db
-- A = Ana (dona da escala pessoal P1: 07h–19h em D-2, D, D+2, D+4...), B = Beto (sem relação).
-- Datas relativas a hoje (America/Sao_Paulo): D+n = n dias depois de hoje.
begin;

select plan(25);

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
select set_config('t.p1r', public.create_personal_schedule('Hospital X', 'teal', pg_temp.pat(-2, '07:00'))::text, true);
select set_config('t.p1', pg_temp.k('p1r')::jsonb ->> 'groupId', true);
select set_config('t.pat1', pg_temp.k('p1r')::jsonb ->> 'patternId', true);

-- Marcar
select set_config('t.v1', public.mark_personal_vacation(pg_temp.d(1), pg_temp.d(5), null,
  array[pg_temp.s1(2), pg_temp.s1(4)])::text, true);
select is((select count(*)::int from public.personal_vacations where id = pg_temp.k('v1')::uuid), 1,
  'férias: grava o período');
select is(pg_temp.status_of(pg_temp.s1(2)) || '/' || pg_temp.status_of(pg_temp.s1(4)), 'day_off/day_off',
  'férias: os plantões do período viram folga na mesma chamada');
select throws_ok($$ select public.mark_personal_vacation(pg_temp.d(5), pg_temp.d(8)) $$,
  'P0001', 'Esse período se sobrepõe a férias que você já marcou. Desfaça as outras antes.',
  'férias: período não pode se sobrepor (nem num único dia)');
select throws_ok($$ select public.mark_personal_vacation(pg_temp.d(-3), pg_temp.d(1), pg_temp.k('p1')::uuid) $$,
  'P0001', 'Esse período se sobrepõe a férias que você já marcou. Desfaça as outras antes.',
  'férias: a sobreposição vale entre escalas diferentes');
select throws_ok($$ select public.mark_personal_vacation(pg_temp.d(10), pg_temp.d(9)) $$,
  'P0001', 'O último dia vem antes do primeiro.', 'férias: último dia antes do primeiro');
select throws_ok($$ select public.mark_personal_vacation(pg_temp.d(10), pg_temp.d(130)) $$,
  'P0001', 'Escolha no máximo 120 dias de uma vez.', 'férias: limite de 120 dias');
select lives_ok($$ select public.mark_personal_vacation(pg_temp.d(10), pg_temp.d(129)) $$,
  'férias: 120 dias exatos cabem');
select throws_ok(
  $$ select public.mark_personal_vacation(pg_temp.d(300), pg_temp.d(301), null, array[pg_temp.s1(-2)]) $$,
  'P0001', 'Esse plantão já começou. Use falta ou atestado.', 'férias: plantão que já começou recusa tudo');
select is(pg_temp.vacations_of(pg_temp.ana()), 2, 'férias: tudo ou nada (o período recusado não ficou gravado)');
select lives_ok($$ select public.mark_personal_vacation(pg_temp.d(200), pg_temp.d(203), pg_temp.k('p1')::uuid) $$,
  'férias: período sem plantão e só de uma escala');

-- Férias bloqueiam plantão novo (C-11): extra pessoal e plantão da troca entram como extra do grupo pessoal.
select throws_ok(
  $$ select public.add_personal_extra(pg_temp.k('p1')::uuid, jsonb_build_object('date', pg_temp.d(201), 'period', 'day')) $$,
  'P0001', 'Esse dia está nas suas férias. Desfaça as férias para marcar plantão nele.',
  'férias: extra num dia de férias é recusado');
select throws_ok(
  $$ select public.register_personal_swap(pg_temp.s1(-2), null) $$,
  'P0001', 'Escolha o dia em que você vai pagar o plantão.', 'férias: (controle) troca sem dia de pagar continua recusada');
select lives_ok(
  $$ select public.add_personal_extra(pg_temp.k('p1')::uuid, jsonb_build_object('date', pg_temp.d(151), 'period', 'day')) $$,
  'férias: extra fora das férias continua valendo');

-- Desfazer
select is(public.undo_personal_vacation(pg_temp.d(1), pg_temp.d(5), null, array[pg_temp.s1(2), pg_temp.s1(4)]), 2,
  'férias: desfaz as folgas e conta quantas');
select is(pg_temp.status_of(pg_temp.s1(2)), 'scheduled', 'férias: o plantão volta');
select is(pg_temp.vacations_of(pg_temp.ana()), 2, 'férias: apaga só o período que cabe no intervalo');

-- Alterar datas (change_personal_vacation)
select set_config('t.vlong', (select v.id::text from public.personal_vacations v where v.from_date = pg_temp.d(10)), true);
select lives_ok(
  $$ select public.change_personal_vacation(pg_temp.k('vlong')::uuid, pg_temp.d(12), pg_temp.d(129), '{}', array[pg_temp.s1(12)]) $$,
  'alterar férias: muda as datas e dá folga no plantão que entra');
select is(pg_temp.status_of(pg_temp.s1(12)), 'day_off', 'alterar férias: o plantão novo do período vira folga');
select lives_ok(
  $$ select public.change_personal_vacation(pg_temp.k('vlong')::uuid, pg_temp.d(14), pg_temp.d(129), array[pg_temp.s1(12)], '{}') $$,
  'alterar férias: encurtar tira a folga do plantão que sai');
select is(pg_temp.status_of(pg_temp.s1(12)), 'scheduled', 'alterar férias: o plantão que saiu volta');
select throws_ok(
  $$ select public.change_personal_vacation((select v.id from public.personal_vacations v where v.from_date = pg_temp.d(200)), pg_temp.d(100), pg_temp.d(203)) $$,
  'P0001', 'Esse período se sobrepõe a férias que você já marcou. Desfaça as outras antes.',
  'alterar férias: não pode passar por cima de outras férias');

-- Privacidade e permissões
select pg_temp.act(pg_temp.beto());
select is(pg_temp.vacations_of(pg_temp.beto()), 0, 'privacidade: Beto não tem férias');
select is((select count(*)::int from public.personal_vacations), 0, 'privacidade (RLS): Beto não vê as férias de Ana');
select throws_ok($$ select public.mark_personal_vacation(pg_temp.d(1), pg_temp.d(2), pg_temp.k('p1')::uuid) $$,
  'P0001', 'Escala pessoal não encontrada.', 'férias: outra pessoa não marca na escala de Ana');
reset role;
set local role anon;
select throws_ok($$ select public.mark_personal_vacation(current_date, current_date) $$,
  '42501', null, 'anon não executa mark_personal_vacation');

select * from finish();
rollback;
