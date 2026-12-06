-- Fase 7: plantão extra (extra_shifts, extra_assignments) e ofertas de extra (extra_offers). Roda com: npx supabase test db
-- A = Ana (gerente do G1, faz plantão), B = Beto (membro do G1 e do G2), C = Carla (membro do G1),
-- D = Davi (gerente do G2, só gestão), E = Eva (sem grupo), F = Fábio (membro do G1).
-- Datas relativas a hoje (America/Sao_Paulo): D+n = n dias depois de hoje. Regras cycle 48h, 12h de plantão.
--   Ana  G1: 07h em D-4, D-2, D+2, D+4, D+6...     Beto G1: 07h em D-3, D-1, D+1, D+3, D+5, D+7, D+9, D+11, D+13...
--   Carla G1: 19h em D-3, D-1, D+1, D+3, D+5...    Beto G2: 07h em D+12, D+14...     Fábio G1: só a partir de D+40.
begin;

select plan(128);

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.email,
       json_build_object('full_name', u.email)::jsonb, now(), now()
from (values
  ('11111111-1111-1111-1111-111111111111', 'ana@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'beto@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'carla@example.test'),
  ('44444444-4444-4444-4444-444444444444', 'davi@example.test'),
  ('55555555-5555-5555-5555-555555555555', 'eva@example.test'),
  ('66666666-6666-6666-6666-666666666666', 'fabio@example.test')
) as u(id, email);

create function pg_temp.act(u text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true)
$$;
create function pg_temp.at(p_days int, p_time text) returns timestamptz language sql as $$
  select (date_trunc('day', now() at time zone 'America/Sao_Paulo') + make_interval(days => p_days) + p_time::interval)
         at time zone 'America/Sao_Paulo'
$$;
create function pg_temp.day(p_days int) returns date language sql as $$
  select (date_trunc('day', now() at time zone 'America/Sao_Paulo') + make_interval(days => p_days))::date
$$;
create function pg_temp.pat(p_days int, p_time text) returns jsonb language sql as $$
  select jsonb_build_object('kind', 'cycle', 'startTime', p_time, 'anchorStart', pg_temp.at(p_days, p_time),
                            'dutyHours', 12, 'cycleHours', 48, 'label', '12x36')
$$;
create function pg_temp.g1() returns uuid language sql as $$ select current_setting('t.g1')::uuid $$;
create function pg_temp.g2() returns uuid language sql as $$ select current_setting('t.g2')::uuid $$;
create function pg_temp.slot(p_days int, p_period text) returns jsonb language sql as $$
  select jsonb_build_object('date', pg_temp.day(p_days)::text, 'period', p_period)
$$;
create function pg_temp.slots(p_a jsonb, p_b jsonb default null) returns jsonb language sql as $$
  select case when p_b is null then jsonb_build_array(p_a) else jsonb_build_array(p_a, p_b) end
$$;
create function pg_temp.ex(p_key text) returns uuid language sql as $$ select current_setting('t.' || p_key)::uuid $$;

set local role authenticated;

select pg_temp.act('11111111-1111-1111-1111-111111111111');
select set_config('t.g1', public.create_group('Grupo Um', '07:00', '19:00', 1, 1)::text, true);
select set_config('t.code1', (select invite_code from public.groups where id = current_setting('t.g1')::uuid), true);
select public.request_pattern(current_setting('t.g1')::uuid, pg_temp.pat(-4, '07:00'));
select pg_temp.act('44444444-4444-4444-4444-444444444444');
select set_config('t.g2', public.create_group('Grupo Dois', '07:00', '19:00', 1, 1, 'rose', false)::text, true);
select set_config('t.code2', (select invite_code from public.groups where id = current_setting('t.g2')::uuid), true);

select pg_temp.act('22222222-2222-2222-2222-222222222222');
select set_config('t.jb1', public.request_join(current_setting('t.code1'), pg_temp.pat(-3, '07:00'))::text, true);
select set_config('t.jb2', public.request_join(current_setting('t.code2'), pg_temp.pat(12, '07:00'))::text, true);
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select set_config('t.jc1', public.request_join(current_setting('t.code1'), pg_temp.pat(-3, '19:00'))::text, true);
select pg_temp.act('66666666-6666-6666-6666-666666666666');
select set_config('t.jf1', public.request_join(current_setting('t.code1'), pg_temp.pat(40, '07:00'))::text, true);

select pg_temp.act('11111111-1111-1111-1111-111111111111');
select public.decide_join_request(current_setting('t.jb1')::uuid, true);
select public.decide_join_request(current_setting('t.jc1')::uuid, true);
select public.decide_join_request(current_setting('t.jf1')::uuid, true);
select pg_temp.act('44444444-4444-4444-4444-444444444444');
select public.decide_join_request(current_setting('t.jb2')::uuid, true);

-- ---------------------------------------------------------------------------------------------
-- Criar: só gerente, validações e horários calculados no servidor
-- ---------------------------------------------------------------------------------------------
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select throws_ok(
  $$ select public.create_extra(pg_temp.g1(), pg_temp.day(6), 'night', 2, array['33333333-3333-3333-3333-333333333333'::uuid]) $$,
  'P0001', 'Só o gerente do grupo pode fazer isso.', 'membro comum não cria extra');
select pg_temp.act('44444444-4444-4444-4444-444444444444');
select throws_ok(
  $$ select public.create_extra(pg_temp.g1(), pg_temp.day(6), 'night', 2, array['33333333-3333-3333-3333-333333333333'::uuid]) $$,
  'P0001', 'Só o gerente do grupo pode fazer isso.', 'gerente de OUTRO grupo não cria extra');
select pg_temp.act('55555555-5555-5555-5555-555555555555');
select throws_ok(
  $$ select public.create_extra(pg_temp.g1(), pg_temp.day(6), 'night', 2, array['33333333-3333-3333-3333-333333333333'::uuid]) $$,
  'P0001', 'Só o gerente do grupo pode fazer isso.', 'quem não é do grupo não cria extra');

select pg_temp.act('11111111-1111-1111-1111-111111111111');
select throws_ok($$ select public.create_extra(pg_temp.g1(), pg_temp.day(6), 'tarde', 2, array['33333333-3333-3333-3333-333333333333'::uuid]) $$,
  'P0001', 'Escolha o dia e o turno.', 'turno inválido');
select throws_ok($$ select public.create_extra(pg_temp.g1(), null, 'day', 2, array['33333333-3333-3333-3333-333333333333'::uuid]) $$,
  'P0001', 'Escolha o dia e o turno.', 'dia nulo');
select throws_ok($$ select public.create_extra(pg_temp.g1(), pg_temp.day(6), 'night', 0, array['33333333-3333-3333-3333-333333333333'::uuid]) $$,
  'P0001', 'Escolha de 1 a 10 vagas.', 'zero vagas');
select throws_ok($$ select public.create_extra(pg_temp.g1(), pg_temp.day(6), 'night', 11, array['33333333-3333-3333-3333-333333333333'::uuid]) $$,
  'P0001', 'Escolha de 1 a 10 vagas.', 'vagas demais');
select throws_ok($$ select public.create_extra(pg_temp.g1(), pg_temp.day(6), 'night', 2, '{}'::uuid[]) $$,
  'P0001', 'Escolha pelo menos uma pessoa para convidar.', 'sem convidados');
select throws_ok($$ select public.create_extra(pg_temp.g1(), pg_temp.day(6), 'night', 2, null) $$,
  'P0001', 'Escolha pelo menos uma pessoa para convidar.', 'convidados nulos');
select throws_ok(
  $$ select public.create_extra(pg_temp.g1(), pg_temp.day(6), 'night', 2, array['55555555-5555-5555-5555-555555555555'::uuid]) $$,
  'P0001', 'Uma das pessoas não faz plantão neste grupo.', 'não convida quem não é do grupo');
select throws_ok($$ select public.create_extra(pg_temp.g1(), pg_temp.day(-1), 'day', 1, array['33333333-3333-3333-3333-333333333333'::uuid]) $$,
  'P0001', 'Esse turno já começou.', 'turno que já começou não vira extra');
select throws_ok($$ select public.create_extra(pg_temp.g1(), pg_temp.day(6), 'night', 2, array['33333333-3333-3333-3333-333333333333'::uuid], repeat('x', 501)) $$,
  'P0001', 'Observação muito longa (até 500 letras).', 'observação até 500 letras');
select pg_temp.act('44444444-4444-4444-4444-444444444444');
select throws_ok(
  $$ select public.create_extra(pg_temp.g2(), pg_temp.day(6), 'night', 1, array['44444444-4444-4444-4444-444444444444'::uuid]) $$,
  'P0001', 'Uma das pessoas não faz plantão neste grupo.', 'gerente só de gestão não é convidado');

-- E1: G1, noite de D+6, 2 vagas; convida Beto, Carla e Fábio.
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select set_config('t.e1', public.create_extra(pg_temp.g1(), pg_temp.day(6), 'night', 2,
  array['22222222-2222-2222-2222-222222222222'::uuid, '33333333-3333-3333-3333-333333333333'::uuid,
        '66666666-6666-6666-6666-666666666666'::uuid, '66666666-6666-6666-6666-666666666666'::uuid],
  '  Cobertura de licença ')::text, true);
select is((select starts_at from public.extra_shifts where id = pg_temp.ex('e1')), pg_temp.at(6, '19:00'),
  'o início sai do horário do grupo, calculado no servidor');
select is((select ends_at from public.extra_shifts where id = pg_temp.ex('e1')), pg_temp.at(7, '07:00'),
  'o fim do turno noturno é no dia seguinte');
select is((select note from public.extra_shifts where id = pg_temp.ex('e1')), 'Cobertura de licença',
  'a observação é gravada sem espaços nas pontas');
select is((select count(*)::int from public.extra_assignments where extra_id = pg_temp.ex('e1')), 3,
  'um convite por pessoa (repetidos são unificados)');
select is((select status from public.extra_shifts where id = pg_temp.ex('e1')), 'open', 'começa aberto');

-- ---------------------------------------------------------------------------------------------
-- Privacidade: quem vê o quê
-- ---------------------------------------------------------------------------------------------
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select is((select count(*)::int from public.extra_shifts where id = pg_temp.ex('e1')), 1,
  'colega do grupo lê o extra');
select is((select count(*)::int from public.extra_assignments where extra_id = pg_temp.ex('e1')), 1,
  'convidada vê só o próprio convite (os outros ainda não aceitaram)');
select pg_temp.act('55555555-5555-5555-5555-555555555555');
select is((select count(*)::int from public.extra_shifts), 0, 'quem não é do grupo não vê extras');
select is((select count(*)::int from public.extra_assignments), 0, 'quem não é do grupo não vê convites');
select pg_temp.act('44444444-4444-4444-4444-444444444444');
select is((select count(*)::int from public.extra_shifts), 0, 'gerente de OUTRO grupo não vê extras');
select is((select count(*)::int from public.extra_assignments), 0, 'gerente de OUTRO grupo não vê convites');
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select is((select count(*)::int from public.extra_assignments where extra_id = pg_temp.ex('e1')), 3,
  'o gerente vê todos os convidados');

-- ---------------------------------------------------------------------------------------------
-- Responder: convite, vagas, início e sobreposição
-- ---------------------------------------------------------------------------------------------
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select throws_ok($$ select public.respond_extra(pg_temp.ex('e1'), true) $$, 'P0001',
  'Você não foi convidado para este extra.', 'quem não foi convidado não aceita (nem o gerente)');
select pg_temp.act('55555555-5555-5555-5555-555555555555');
select throws_ok($$ select public.respond_extra(pg_temp.ex('e1'), true) $$, 'P0001', 'Extra não encontrado.',
  'quem não é do grupo não descobre o extra');
select pg_temp.act('44444444-4444-4444-4444-444444444444');
select throws_ok($$ select public.respond_extra(pg_temp.ex('e1'), true) $$, 'P0001', 'Extra não encontrado.',
  'gerente de outro grupo não responde');
select throws_ok($$ select public.respond_extra(gen_random_uuid(), true) $$, 'P0001', 'Extra não encontrado.',
  'id inexistente');
select throws_ok($$ select public.respond_extra(pg_temp.ex('e1'), null) $$, 'P0001', 'Resposta inválida.',
  'resposta nula');

select pg_temp.act('22222222-2222-2222-2222-222222222222');
select lives_ok($$ select public.respond_extra(pg_temp.ex('e1'), true) $$, 'Beto aceita');
select is((select status from public.extra_assignments where extra_id = pg_temp.ex('e1')
  and user_id = '22222222-2222-2222-2222-222222222222'), 'accepted', 'o aceite é gravado');
select lives_ok($$ select public.respond_extra(pg_temp.ex('e1'), true) $$, 'aceitar de novo é inofensivo');
select is((select status from public.extra_shifts where id = pg_temp.ex('e1')), 'open', '1 de 2 vagas: segue aberto');

select pg_temp.act('33333333-3333-3333-3333-333333333333');
select lives_ok($$ select public.respond_extra(pg_temp.ex('e1'), true) $$, 'Carla aceita a segunda vaga');
select is((select status from public.extra_shifts where id = pg_temp.ex('e1')), 'filled', '2 de 2: preenchido');

select pg_temp.act('66666666-6666-6666-6666-666666666666');
select throws_ok($$ select public.respond_extra(pg_temp.ex('e1'), true) $$, 'P0001',
  'As vagas desse extra já foram preenchidas.', 'as vagas não passam do número de vagas');
select is((select count(*)::int from public.extra_assignments where extra_id = pg_temp.ex('e1')), 3,
  'Fábio vê o próprio convite e os dois aceites dos colegas, não as recusas');
select lives_ok($$ select public.respond_extra(pg_temp.ex('e1'), false) $$, 'Fábio recusa');

select pg_temp.act('33333333-3333-3333-3333-333333333333');
select is((select count(*)::int from public.extra_assignments where extra_id = pg_temp.ex('e1')), 2,
  'colega vê só os aceites (Beto e ela); a recusa do Fábio fica oculta');
select lives_ok($$ select public.respond_extra(pg_temp.ex('e1'), false) $$, 'Carla desiste da vaga');
select is((select status from public.extra_shifts where id = pg_temp.ex('e1')), 'open', 'a vaga liberada reabre o extra');

select pg_temp.act('66666666-6666-6666-6666-666666666666');
select lives_ok($$ select public.respond_extra(pg_temp.ex('e1'), true) $$, 'Fábio muda de ideia e pega a vaga');
select is((select status from public.extra_shifts where id = pg_temp.ex('e1')), 'filled', 'preenchido de novo');

-- Sobreposição no mesmo grupo e entre grupos (P-05)
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select set_config('t.e2', public.create_extra(pg_temp.g1(), pg_temp.day(1), 'day', 1,
  array['22222222-2222-2222-2222-222222222222'::uuid])::text, true);
select set_config('t.e3', public.create_extra(pg_temp.g1(), pg_temp.day(12), 'day', 2,
  array['22222222-2222-2222-2222-222222222222'::uuid, '33333333-3333-3333-3333-333333333333'::uuid])::text, true);
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select throws_ok($$ select public.respond_extra(pg_temp.ex('e2'), true) $$, 'P0001',
  'Você já tem plantão nesse horário.', 'plantão do mesmo grupo no horário recusa o aceite');
select throws_ok($$ select public.respond_extra(pg_temp.ex('e3'), true) $$, 'P0001',
  'Você já tem plantão nesse horário.', 'plantão de OUTRO grupo no horário recusa o aceite (P-05)');
select is((select status from public.extra_assignments where extra_id = pg_temp.ex('e3')
  and user_id = '22222222-2222-2222-2222-222222222222'), 'pending', 'a recusa do banco não grava nada');
select lives_ok($$ select public.respond_extra(pg_temp.ex('e3'), false) $$, 'recusar não exige estar livre');
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select lives_ok($$ select public.respond_extra(pg_temp.ex('e3'), true) $$, 'quem está livre aceita');

-- O extra aceito conta na sobreposição, em qualquer grupo; o recusado/pendente não
reset role;
select ok(public.has_shift_overlap('33333333-3333-3333-3333-333333333333', pg_temp.at(12, '08:00'),
  pg_temp.at(12, '09:00'), '{}'::text[]), 'o extra aceito bloqueia sobreposição (user_shifts_between)');
select ok(not public.has_shift_overlap('22222222-2222-2222-2222-222222222222', pg_temp.at(6, '20:00'),
  pg_temp.at(6, '21:00'), array['rx_' || current_setting('t.e1') || '_22222222-2222-2222-2222-222222222222']),
  'o próprio extra pode ser excluído da conferência');
select ok(public.has_shift_overlap('22222222-2222-2222-2222-222222222222', pg_temp.at(6, '20:00'),
  pg_temp.at(6, '21:00'), '{}'::text[]), 'o extra aceito do Beto também conta');
select ok(not public.has_shift_overlap('55555555-5555-5555-5555-555555555555', pg_temp.at(6, '20:00'),
  pg_temp.at(6, '21:00'), '{}'::text[]), 'o extra de outra pessoa não conta para quem não aceitou');
set local role authenticated;

-- Turno que já começou: aceitar e recusar são recusados (o horário é movido no banco para simular)
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select set_config('t.e4', public.create_extra(pg_temp.g1(), pg_temp.day(9), 'day', 1,
  array['33333333-3333-3333-3333-333333333333'::uuid])::text, true);
reset role;
update public.extra_shifts set starts_at = now() - interval '1 hour', ends_at = now() + interval '5 hours'
 where id = current_setting('t.e4')::uuid;
set local role authenticated;
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select throws_ok($$ select public.respond_extra(pg_temp.ex('e4'), true) $$, 'P0001', 'Esse turno já começou.',
  'turno iniciado não aceita');
select throws_ok($$ select public.respond_extra(pg_temp.ex('e4'), false) $$, 'P0001', 'Esse turno já começou.',
  'turno iniciado não recusa');
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select throws_ok($$ select public.cancel_extra(pg_temp.ex('e4')) $$, 'P0001', 'Esse turno já começou.',
  'turno iniciado não cancela');

-- ---------------------------------------------------------------------------------------------
-- Cancelar: só o gerente, só extra aberto
-- ---------------------------------------------------------------------------------------------
select set_config('t.e5', public.create_extra(pg_temp.g1(), pg_temp.day(20), 'day', 2,
  array['33333333-3333-3333-3333-333333333333'::uuid])::text, true);
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select lives_ok($$ select public.respond_extra(pg_temp.ex('e5'), true) $$, 'Carla aceita o extra do dia 20');
select throws_ok($$ select public.cancel_extra(pg_temp.ex('e5')) $$, 'P0001', 'Extra não encontrado.',
  'membro comum não cancela');
select pg_temp.act('44444444-4444-4444-4444-444444444444');
select throws_ok($$ select public.cancel_extra(pg_temp.ex('e5')) $$, 'P0001', 'Extra não encontrado.',
  'gerente de outro grupo não cancela');
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select throws_ok($$ select public.cancel_extra(pg_temp.ex('e1')) $$, 'P0001',
  'Esse extra já está com as vagas preenchidas.', 'extra preenchido não cancela');
select lives_ok($$ select public.cancel_extra(pg_temp.ex('e5')) $$, 'o gerente cancela o extra aberto');
select is((select status from public.extra_shifts where id = pg_temp.ex('e5')), 'cancelled', 'fica cancelado');
select throws_ok($$ select public.cancel_extra(pg_temp.ex('e5')) $$, 'P0001', 'Esse extra já foi cancelado.',
  'cancelar de novo');
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select throws_ok($$ select public.respond_extra(pg_temp.ex('e5'), true) $$, 'P0001', 'Esse extra foi cancelado.',
  'extra cancelado não aceita');
reset role;
select ok(not public.has_shift_overlap('33333333-3333-3333-3333-333333333333', pg_temp.at(20, '08:00'),
  pg_temp.at(20, '09:00'), '{}'::text[]), 'extra cancelado deixa de contar na sobreposição');
set local role authenticated;

-- ---------------------------------------------------------------------------------------------
-- Oferta do membro: criar, validar, cancelar
-- ---------------------------------------------------------------------------------------------
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select set_config('t.o1', public.create_extra_offer(pg_temp.g1(),
  pg_temp.slots(pg_temp.slot(9, 'day'), pg_temp.slot(10, 'night')), '  Posso ajudar ')::text, true);
select is((select status from public.extra_offers where id = pg_temp.ex('o1')), 'pending', 'a oferta nasce pendente');
select is((select note from public.extra_offers where id = pg_temp.ex('o1')), 'Posso ajudar', 'nota sem espaços nas pontas');
select throws_ok($$ select public.create_extra_offer(pg_temp.g1(), pg_temp.slots(pg_temp.slot(9, 'night'))) $$,
  'P0001', 'Você já tem plantão em um dos turnos.', 'não oferece turno em que já trabalha (P-05)');
select throws_ok($$ select public.create_extra_offer(pg_temp.g1(), pg_temp.slots(pg_temp.slot(-1, 'day'))) $$,
  'P0001', 'Um dos turnos já começou.', 'não oferece turno que já começou');
select throws_ok($$ select public.create_extra_offer(pg_temp.g1(), '[]'::jsonb) $$, 'P0001',
  'Escolha pelo menos um turno.', 'oferta sem turnos');
select throws_ok($$ select public.create_extra_offer(pg_temp.g1(), '{"date":"2030-01-01"}'::jsonb) $$, 'P0001',
  'Turnos inválidos.', 'turnos fora do formato');
select throws_ok($$ select public.create_extra_offer(pg_temp.g1(), '[{"date":"2030-02-31","period":"day"}]'::jsonb) $$,
  'P0001', 'Turnos inválidos.', 'data impossível');
select throws_ok($$ select public.create_extra_offer(pg_temp.g1(),
  pg_temp.slots(pg_temp.slot(9, 'day'), pg_temp.slot(9, 'day'))) $$, 'P0001', 'Turnos inválidos.', 'turnos repetidos');
select pg_temp.act('55555555-5555-5555-5555-555555555555');
select throws_ok($$ select public.create_extra_offer(pg_temp.g1(), pg_temp.slots(pg_temp.slot(9, 'day'))) $$,
  'P0001', 'Você não faz plantão neste grupo.', 'quem não é do grupo não se oferece');
select pg_temp.act('44444444-4444-4444-4444-444444444444');
select throws_ok($$ select public.create_extra_offer(pg_temp.g2(), pg_temp.slots(pg_temp.slot(9, 'day'))) $$,
  'P0001', 'Você não faz plantão neste grupo.', 'gerente só de gestão não se oferece');

-- Privacidade da oferta: a pessoa e os gerentes do grupo
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select is((select count(*)::int from public.extra_offers), 0, 'colega comum não vê a oferta');
select pg_temp.act('44444444-4444-4444-4444-444444444444');
select is((select count(*)::int from public.extra_offers), 0, 'gerente de outro grupo não vê a oferta');
select pg_temp.act('55555555-5555-5555-5555-555555555555');
select is((select count(*)::int from public.extra_offers), 0, 'quem não é do grupo não vê a oferta');
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select is((select count(*)::int from public.extra_offers), 1, 'a pessoa vê a própria oferta');
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select is((select count(*)::int from public.extra_offers), 1, 'o gerente do grupo vê a oferta');

-- Cancelar a oferta
select pg_temp.act('66666666-6666-6666-6666-666666666666');
select set_config('t.o2', public.create_extra_offer(pg_temp.g1(), pg_temp.slots(pg_temp.slot(30, 'day')))::text, true);
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select throws_ok($$ select public.cancel_extra_offer(pg_temp.ex('o2')) $$, 'P0001', 'Pedido não encontrado.',
  'só a própria pessoa cancela a oferta');
select pg_temp.act('66666666-6666-6666-6666-666666666666');
select lives_ok($$ select public.cancel_extra_offer(pg_temp.ex('o2')) $$, 'a pessoa cancela a oferta pendente');
select is((select status from public.extra_offers where id = pg_temp.ex('o2')), 'cancelled', 'fica cancelada');
select throws_ok($$ select public.cancel_extra_offer(pg_temp.ex('o2')) $$, 'P0001', 'Pedido não está mais pendente.',
  'cancelar de novo');
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select throws_ok($$ select public.decide_extra_offer(pg_temp.ex('o2'), '[]'::jsonb) $$, 'P0001',
  'Pedido não está mais pendente.', 'oferta cancelada não é decidida');

-- ---------------------------------------------------------------------------------------------
-- Decidir a oferta: só gerente, transacional, vira plantão extra
-- ---------------------------------------------------------------------------------------------
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select throws_ok($$ select public.decide_extra_offer(pg_temp.ex('o1'), pg_temp.slots(pg_temp.slot(9, 'day'))) $$,
  'P0001', 'Pedido não encontrado.', 'membro comum não decide');
select pg_temp.act('44444444-4444-4444-4444-444444444444');
select throws_ok($$ select public.decide_extra_offer(pg_temp.ex('o1'), pg_temp.slots(pg_temp.slot(9, 'day'))) $$,
  'P0001', 'Pedido não encontrado.', 'gerente de outro grupo não decide');
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select throws_ok($$ select public.decide_extra_offer(pg_temp.ex('o1'), pg_temp.slots(pg_temp.slot(11, 'day'))) $$,
  'P0001', 'Esse turno não está entre os oferecidos.', 'não aprova turno que não foi oferecido');
select is((select status from public.extra_offers where id = pg_temp.ex('o1')), 'pending',
  'a recusa do banco não grava nada na oferta');
select lives_ok($$ select public.decide_extra_offer(pg_temp.ex('o1'), pg_temp.slots(pg_temp.slot(9, 'day')), 'Só esse') $$,
  'o gerente aprova um dos turnos');
select is((select status from public.extra_offers where id = pg_temp.ex('o1')), 'partially_approved',
  'aprovação parcial');
select is((select manager_note from public.extra_offers where id = pg_temp.ex('o1')), 'Só esse', 'nota do gerente');
select is((select decided_by from public.extra_offers where id = pg_temp.ex('o1')),
  '11111111-1111-1111-1111-111111111111'::uuid, 'quem decidiu fica registrado');
select is((select count(*)::int from public.extra_shifts s join public.extra_assignments a on a.extra_id = s.id
  where s.group_id = pg_temp.g1() and s.date = pg_temp.day(9) and s.period = 'day'
    and a.user_id = '33333333-3333-3333-3333-333333333333' and a.status = 'accepted'
    and s.slots = 1 and s.status = 'filled' and s.starts_at = pg_temp.at(9, '07:00')), 1,
  'a oferta aprovada vira plantão extra da pessoa (1 vaga, já aceito)');
select is((select count(*)::int from public.extra_shifts s
  where s.group_id = pg_temp.g1() and s.date = pg_temp.day(9) and s.period = 'day' and s.note is not null), 0,
  'a observação da oferta (privada) não vai para o extra, que todo o grupo lê');
select throws_ok($$ select public.decide_extra_offer(pg_temp.ex('o1'), '[]'::jsonb) $$, 'P0001',
  'Pedido não está mais pendente.', 'decidir de novo');
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select is((select count(*)::int from public.extra_assignments a join public.extra_shifts s on s.id = a.extra_id
  where s.date = pg_temp.day(9) and a.user_id = '33333333-3333-3333-3333-333333333333'), 1,
  'colegas veem quem está no extra aprovado');
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select is((select approved_slots from public.extra_offers where id = pg_temp.ex('o1')),
  pg_temp.slots(pg_temp.slot(9, 'day')), 'os turnos aprovados ficam na oferta');
reset role;
select ok(public.has_shift_overlap('33333333-3333-3333-3333-333333333333', pg_temp.at(9, '08:00'),
  pg_temp.at(9, '09:00'), '{}'::text[]), 'o extra aprovado conta na sobreposição');
set local role authenticated;

-- Recusa (lista vazia)
select pg_temp.act('66666666-6666-6666-6666-666666666666');
select set_config('t.o3', public.create_extra_offer(pg_temp.g1(), pg_temp.slots(pg_temp.slot(31, 'night')))::text, true);
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select lives_ok($$ select public.decide_extra_offer(pg_temp.ex('o3'), '[]'::jsonb, 'Sem vaga') $$, 'o gerente recusa');
select is((select status from public.extra_offers where id = pg_temp.ex('o3')), 'rejected', 'recusada');
select is((select approved_slots from public.extra_offers where id = pg_temp.ex('o3')), null, 'sem turnos aprovados');

-- Aprovar o oferecido inteiro vira `approved`
select pg_temp.act('66666666-6666-6666-6666-666666666666');
select set_config('t.o4', public.create_extra_offer(pg_temp.g1(), pg_temp.slots(pg_temp.slot(32, 'day')))::text, true);
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select lives_ok($$ select public.decide_extra_offer(pg_temp.ex('o4'), pg_temp.slots(pg_temp.slot(32, 'day'))) $$,
  'aprova tudo');
select is((select status from public.extra_offers where id = pg_temp.ex('o4')), 'approved', 'aprovada por inteiro');

-- Revalidação na aprovação: sobreposição surgida depois e turno que já começou. Nada é gravado.
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select set_config('t.o5', public.create_extra_offer(pg_temp.g1(), pg_temp.slots(pg_temp.slot(14, 'day')))::text, true);
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select set_config('t.e6', public.create_extra(pg_temp.g1(), pg_temp.day(14), 'day', 1,
  array['33333333-3333-3333-3333-333333333333'::uuid])::text, true);
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select lives_ok($$ select public.respond_extra(pg_temp.ex('e6'), true) $$, 'Carla aceita outro extra no mesmo turno');
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select throws_ok($$ select public.decide_extra_offer(pg_temp.ex('o5'), pg_temp.slots(pg_temp.slot(14, 'day'))) $$,
  'P0001', 'A pessoa já tem plantão em um dos turnos. Aprove só os livres.', 'sobreposição na aprovação é recusada');
select is((select count(*)::int from public.extra_shifts where date = pg_temp.day(14) and slots = 1 and status = 'filled'
  and created_by = '11111111-1111-1111-1111-111111111111' and id <> pg_temp.ex('e6')), 0, 'nada foi criado');
select is((select status from public.extra_offers where id = pg_temp.ex('o5')), 'pending', 'a oferta continua pendente');
reset role;
update public.extra_offers set slots = jsonb_build_array(jsonb_build_object('date', pg_temp.day(-1)::text, 'period', 'day'))
 where id = current_setting('t.o5')::uuid;
set local role authenticated;
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select throws_ok($$ select public.decide_extra_offer(pg_temp.ex('o5'), pg_temp.slots(pg_temp.slot(-1, 'day'))) $$,
  'P0001', 'Um dos turnos já começou. Aprove só os que ainda não começaram.', 'turno iniciado na aprovação é recusado');
select lives_ok($$ select public.decide_extra_offer(pg_temp.ex('o5'), '[]'::jsonb) $$, 'mas ainda dá para recusar');

-- ---------------------------------------------------------------------------------------------
-- Escrita direta negada; sem login; anon
-- ---------------------------------------------------------------------------------------------
select throws_ok($$ insert into public.extra_shifts (group_id, date, period, starts_at, ends_at, slots)
  values (gen_random_uuid(), now()::date, 'day', now(), now() + interval '1 hour', 1) $$, '42501', null,
  'insert direto em extra_shifts negado');
select throws_ok($$ update public.extra_shifts set slots = 10 $$, '42501', null, 'update direto em extra_shifts negado');
select throws_ok($$ insert into public.extra_assignments (extra_id, user_id, group_id, status)
  values (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'accepted') $$, '42501', null,
  'insert direto em extra_assignments negado');
select throws_ok($$ update public.extra_assignments set status = 'accepted' $$, '42501', null,
  'update direto em extra_assignments negado');
select throws_ok($$ delete from public.extra_assignments $$, '42501', null, 'delete direto em extra_assignments negado');
select throws_ok($$ insert into public.extra_offers (group_id, user_id, slots)
  values (gen_random_uuid(), gen_random_uuid(), '[]') $$, '42501', null, 'insert direto em extra_offers negado');
select throws_ok($$ update public.extra_offers set status = 'approved' $$, '42501', null,
  'update direto em extra_offers negado');

select set_config('request.jwt.claims', json_build_object('role', 'authenticated')::text, true);
select throws_ok($$ select public.create_extra(gen_random_uuid(), now()::date, 'day', 1, array[gen_random_uuid()]) $$,
  'P0001', 'Faça login para continuar.', 'create_extra exige auth.uid()');
select throws_ok($$ select public.respond_extra(gen_random_uuid(), true) $$, 'P0001', 'Faça login para continuar.',
  'respond_extra exige auth.uid()');

reset role;
set local role anon;
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
select throws_ok($$ select public.create_extra(gen_random_uuid(), now()::date, 'day', 1, array[gen_random_uuid()]) $$,
  '42501', null, 'anon não executa create_extra');
select throws_ok($$ select public.respond_extra(gen_random_uuid(), true) $$, '42501', null, 'anon não executa respond_extra');
select throws_ok($$ select public.cancel_extra(gen_random_uuid()) $$, '42501', null, 'anon não executa cancel_extra');
select throws_ok($$ select public.create_extra_offer(gen_random_uuid(), '[]') $$, '42501', null,
  'anon não executa create_extra_offer');
select throws_ok($$ select public.cancel_extra_offer(gen_random_uuid()) $$, '42501', null,
  'anon não executa cancel_extra_offer');
select throws_ok($$ select public.decide_extra_offer(gen_random_uuid(), '[]') $$, '42501', null,
  'anon não executa decide_extra_offer');
select throws_ok($$ select count(*) from public.extra_shifts $$, '42501', null, 'anon não lê extras');
select throws_ok($$ select count(*) from public.extra_assignments $$, '42501', null, 'anon não lê convites');
select throws_ok($$ select count(*) from public.extra_offers $$, '42501', null, 'anon não lê ofertas');

reset role;

select * from finish();

rollback;
