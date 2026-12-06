-- Fase 6: faltas/atestados (shift_absences) e pedidos de folga (leave_requests). Roda com: npx supabase test db
-- A = Ana (gerente do G1, faz plantão), B = Beto (membro do G1 e do G2), C = Carla (membro do G1),
-- D = Davi (gerente do G2, só gestão), E = Eva (sem grupo), F = Fábio (membro do G1).
-- Datas relativas a hoje (America/Sao_Paulo): D+n = n dias depois de hoje. Regras cycle 48h, 12h de plantão.
--   Ana  G1: 07h em D-4, D-2, D+2, D+4, D+6...     Beto G1: 07h em D-3, D-1, D+1, D+3, D+5, D+7, D+9, D+11...
--   Carla G1: 19h em D-3, D-1, D+1, D+3, D+5...    Beto G2: 07h em D+12, D+14...
begin;

select plan(120);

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
create function pg_temp.pat(p_days int, p_time text) returns jsonb language sql as $$
  select jsonb_build_object('kind', 'cycle', 'startTime', p_time, 'anchorStart', pg_temp.at(p_days, p_time),
                            'dutyHours', 12, 'cycleHours', 48, 'label', '12x36')
$$;
create function pg_temp.sid(p_pat uuid, p_ts timestamptz) returns text language sql as $$
  select 'sh_' || p_pat::text || '_' || to_char(p_ts at time zone 'America/Sao_Paulo', 'YYYYMMDDHH24')
$$;
-- Plantão de Ana / Beto (07h) / Carla (19h) / Beto no G2 em D+n.
create function pg_temp.sa(p_days int) returns text language sql as $$
  select pg_temp.sid(current_setting('t.pa')::uuid, pg_temp.at(p_days, '07:00')) $$;
create function pg_temp.sb(p_days int) returns text language sql as $$
  select pg_temp.sid(current_setting('t.pb')::uuid, pg_temp.at(p_days, '07:00')) $$;
create function pg_temp.sc(p_days int) returns text language sql as $$
  select pg_temp.sid(current_setting('t.pc')::uuid, pg_temp.at(p_days, '19:00')) $$;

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

reset role;
select set_config('t.pa', (select id::text from public.schedule_patterns
  where user_id = '11111111-1111-1111-1111-111111111111' and active), true);
select set_config('t.pb', (select id::text from public.schedule_patterns
  where user_id = '22222222-2222-2222-2222-222222222222' and group_id = current_setting('t.g1')::uuid and active), true);
select set_config('t.pbg2', (select id::text from public.schedule_patterns
  where user_id = '22222222-2222-2222-2222-222222222222' and group_id = current_setting('t.g2')::uuid and active), true);
select set_config('t.pc', (select id::text from public.schedule_patterns
  where user_id = '33333333-3333-3333-3333-333333333333' and active), true);

-- ---------------------------------------------------------------------------------------------
-- Falta: quem registra, regra de tempo e validações
-- ---------------------------------------------------------------------------------------------
set local role authenticated;

select pg_temp.act('22222222-2222-2222-2222-222222222222');
select lives_ok(
  $$ select public.set_shift_absence(pg_temp.sb(-3), 'absence', '  Atrasei demais  ') $$,
  'a pessoa marca falta no próprio plantão que já começou'
);
select is((select status from public.shift_overrides where id = pg_temp.sb(-3)), 'absent', 'o plantão fica ausente');
select is((select type from public.shift_absences where shift_id = pg_temp.sb(-3)), 'absence', 'o tipo é gravado');
select is((select note from public.shift_absences where shift_id = pg_temp.sb(-3)), 'Atrasei demais',
  'a observação é gravada sem espaços nas pontas');
select is((select user_id from public.shift_absences where shift_id = pg_temp.sb(-3)),
  '22222222-2222-2222-2222-222222222222'::uuid, 'o registro é de quem está com o plantão');

select throws_ok(
  $$ select public.set_shift_absence(pg_temp.sb(1), 'absence', null) $$,
  'P0001', 'Só dá para marcar falta depois que o plantão começa.', 'falta antes do início é recusada'
);
select lives_ok(
  $$ select public.set_shift_absence(pg_temp.sb(1), 'medical_leave', 'Consulta marcada') $$,
  'atestado vale a qualquer momento, inclusive em plantão futuro'
);
select throws_ok($$ select public.set_shift_absence(pg_temp.sb(-1), 'folga', null) $$, 'P0001',
  'Escolha falta ou atestado.', 'tipo inválido');
select throws_ok($$ select public.set_shift_absence(pg_temp.sb(-1), null, null) $$, 'P0001',
  'Escolha falta ou atestado.', 'tipo nulo');
select throws_ok($$ select public.set_shift_absence(pg_temp.sb(-1), 'absence', repeat('x', 501)) $$, 'P0001',
  'Observação muito longa (até 500 letras).', 'observação até 500 letras');
select throws_ok($$ select public.set_shift_absence('lixo', 'absence', null) $$, 'P0001', 'Plantão não encontrado.',
  'id inexistente');
select throws_ok($$ select public.set_shift_absence(pg_temp.sa(-2), 'absence', null) $$, 'P0001',
  'Esse plantão não é seu.', 'plantão de outra pessoa do grupo é recusado (membro comum)');
select throws_ok($$ select public.set_shift_absence(pg_temp.sb(12), 'absence', null) $$, 'P0001',
  'Plantão não encontrado.', 'id de plantão que nenhuma regra gera (D+12 fora do ciclo)');

select pg_temp.act('33333333-3333-3333-3333-333333333333');
select throws_ok($$ select public.set_shift_absence(pg_temp.sb(-1), 'absence', null) $$, 'P0001',
  'Esse plantão não é seu.', 'colega comum não registra falta do outro');
select throws_ok($$ select public.clear_shift_absence(pg_temp.sb(-3)) $$, 'P0001', 'Esse plantão não é seu.',
  'colega comum não remove o registro do outro');

select pg_temp.act('55555555-5555-5555-5555-555555555555');
select throws_ok($$ select public.set_shift_absence(pg_temp.sb(-1), 'absence', null) $$, 'P0001',
  'Plantão não encontrado.', 'quem não é do grupo não descobre o plantão');
select throws_ok($$ select public.clear_shift_absence(pg_temp.sb(-3)) $$, 'P0001', 'Plantão não encontrado.',
  'quem não é do grupo não remove registro');

select pg_temp.act('44444444-4444-4444-4444-444444444444');
select throws_ok($$ select public.set_shift_absence(pg_temp.sb(-1), 'absence', null) $$, 'P0001',
  'Plantão não encontrado.', 'gerente de OUTRO grupo não registra');

-- ---------------------------------------------------------------------------------------------
-- Privacidade: colegas veem só "ausente"; tipo e nota são da pessoa e dos gerentes
-- ---------------------------------------------------------------------------------------------
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select is((select status from public.shift_overrides where id = pg_temp.sb(-3)), 'absent',
  'colega comum vê o plantão como ausente');
select is((select status from public.shift_overrides where id = pg_temp.sb(1)), 'absent',
  'colega comum vê o plantão do atestado só como ausente (nunca "atestado")');
select is((select count(*)::int from public.shift_absences), 0, 'colega comum não lê nenhum registro de falta/atestado');
select is((select count(*)::int from public.shift_overrides where status = 'medical_leave'), 0,
  'nenhum plantão tem status "atestado" para colegas');
select pg_temp.act('66666666-6666-6666-6666-666666666666');
select is((select count(*)::int from public.shift_absences), 0, 'outro membro comum também não lê');
select pg_temp.act('55555555-5555-5555-5555-555555555555');
select is((select count(*)::int from public.shift_absences), 0, 'quem não é do grupo não lê');
select is((select count(*)::int from public.shift_overrides), 0, 'quem não é do grupo não lê os plantões alterados');
select pg_temp.act('44444444-4444-4444-4444-444444444444');
select is((select count(*)::int from public.shift_absences), 0, 'gerente de outro grupo não lê');
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select is((select type from public.shift_absences where shift_id = pg_temp.sb(1)), 'medical_leave',
  'a própria pessoa lê o tipo');
select is((select note from public.shift_absences where shift_id = pg_temp.sb(1)), 'Consulta marcada',
  'a própria pessoa lê a observação');
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select is((select count(*)::int from public.shift_absences), 2, 'o gerente do grupo lê todos os registros do grupo');
select is((select type from public.shift_absences where shift_id = pg_temp.sb(1)), 'medical_leave',
  'o gerente lê o tipo e a observação');

-- ---------------------------------------------------------------------------------------------
-- Gerente registra de qualquer membro; corrigir e remover
-- ---------------------------------------------------------------------------------------------
select lives_ok(
  $$ select public.set_shift_absence(pg_temp.sc(-3), 'absence', 'Não apareceu') $$,
  'o gerente marca falta no plantão de um membro'
);
select is((select created_by from public.shift_absences where shift_id = pg_temp.sc(-3)),
  '11111111-1111-1111-1111-111111111111'::uuid, 'o registro guarda quem criou');
select is((select user_id from public.shift_absences where shift_id = pg_temp.sc(-3)),
  '33333333-3333-3333-3333-333333333333'::uuid, '...mas é do membro');
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select is((select type from public.shift_absences where shift_id = pg_temp.sc(-3)), 'absence',
  'o membro lê o registro que o gerente fez sobre ele');

select pg_temp.act('22222222-2222-2222-2222-222222222222');
select lives_ok($$ select public.set_shift_absence(pg_temp.sb(-3), 'medical_leave', null) $$,
  'a pessoa corrige o registro (falta vira atestado)');
select is((select type from public.shift_absences where shift_id = pg_temp.sb(-3)), 'medical_leave', 'tipo corrigido');
select is((select note from public.shift_absences where shift_id = pg_temp.sb(-3)), null, 'observação corrigida para vazia');
select is((select count(*)::int from public.shift_absences where shift_id = pg_temp.sb(-3)), 1,
  'continua um registro só por plantão');

select lives_ok($$ select public.clear_shift_absence(pg_temp.sb(-3)) $$, 'a pessoa remove o próprio registro');
select is((select status from public.shift_overrides where id = pg_temp.sb(-3)), 'scheduled',
  'sem registro o plantão volta a agendado');
select is((select count(*)::int from public.shift_absences where shift_id = pg_temp.sb(-3)), 0, 'registro apagado');
select throws_ok($$ select public.clear_shift_absence(pg_temp.sb(-3)) $$, 'P0001',
  'Esse plantão não tem falta nem atestado.', 'não há o que remover');
select throws_ok($$ select public.clear_shift_absence(pg_temp.sb(-1)) $$, 'P0001', 'Plantão não encontrado.',
  'plantão sem linha alterada não tem registro');

select pg_temp.act('11111111-1111-1111-1111-111111111111');
select lives_ok($$ select public.clear_shift_absence(pg_temp.sc(-3)) $$, 'o gerente remove o registro de um membro');
select is((select status from public.shift_overrides where id = pg_temp.sc(-3)), 'scheduled', 'plantão do membro volta');

-- ---------------------------------------------------------------------------------------------
-- Falta e troca: o plantão ausente não entra em troca; pedidos pendentes dele expiram
-- ---------------------------------------------------------------------------------------------
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select set_config('t.sw1', public.request_swap(pg_temp.sb(3), '33333333-3333-3333-3333-333333333333', '{}',
  'Cobre pra mim?')::text, true);
select lives_ok($$ select public.set_shift_absence(pg_temp.sb(3), 'medical_leave', null) $$,
  'registrar atestado em plantão com pedido de troca pendente');
select is((select status from public.swap_requests where id = current_setting('t.sw1')::uuid), 'expired',
  'o pedido de troca pendente do plantão expira');
select throws_ok(
  $$ select public.request_swap(pg_temp.sb(3), '33333333-3333-3333-3333-333333333333', '{}', 'de novo') $$,
  'P0001', 'Esse plantão não é seu.', 'plantão ausente não entra em troca'
);
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select throws_ok(
  $$ select public.request_swap(pg_temp.sc(5), '22222222-2222-2222-2222-222222222222', array[pg_temp.sb(3)], 'oi') $$,
  'P0001', 'Um dos plantões oferecidos não está disponível.', 'plantão ausente não pode ser oferecido numa troca'
);
reset role;
select ok(public.has_shift_overlap('22222222-2222-2222-2222-222222222222', pg_temp.at(3, '08:00'),
  pg_temp.at(3, '09:00'), '{}'), 'falta/atestado continua bloqueando sobreposição (P-05)');
select throws_ok($$ update public.shift_overrides set status = 'medical_leave' $$, '23514', null,
  'o banco não aceita "atestado" como status do plantão (o tipo só existe em shift_absences)');
set local role authenticated;

-- ---------------------------------------------------------------------------------------------
-- Pedido de folga: validações
-- ---------------------------------------------------------------------------------------------
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select throws_ok($$ select public.request_leave('{}', 'bank_hours', null) $$, 'P0001',
  'Marque pelo menos um plantão.', 'sem plantão');
select throws_ok($$ select public.request_leave(array[pg_temp.sb(5)], 'ferias', null) $$, 'P0001', 'Motivo inválido.',
  'motivo inválido');
select throws_ok($$ select public.request_leave(array[pg_temp.sb(5)], 'other', repeat('x', 501)) $$, 'P0001',
  'Observação muito longa (até 500 letras).', 'observação até 500 letras');
select throws_ok($$ select public.request_leave(array[pg_temp.sb(5), pg_temp.sb(5)], 'other', null) $$, 'P0001',
  'Plantões inválidos.', 'plantões repetidos');
select throws_ok($$ select public.request_leave(array[pg_temp.sa(2)], 'other', null) $$, 'P0001',
  'Esse plantão não é seu.', 'plantão alheio é recusado');
select throws_ok($$ select public.request_leave(array[pg_temp.sb(-1)], 'other', null) $$, 'P0001',
  'Esse plantão já começou.', 'plantão que já começou');
select throws_ok($$ select public.request_leave(array[pg_temp.sb(3)], 'other', null) $$, 'P0001',
  'Esse plantão não é seu.', 'plantão com atestado não entra em pedido de folga');
select throws_ok(
  $$ select public.request_leave(array[pg_temp.sb(5), pg_temp.sid(current_setting('t.pbg2')::uuid, pg_temp.at(12, '07:00'))],
       'other', null) $$,
  'P0001', 'Os plantões de um pedido precisam ser do mesmo grupo.', 'plantões de grupos diferentes'
);
select throws_ok($$ select public.request_leave(array['lixo'], 'other', null) $$, 'P0001', 'Plantão não encontrado.',
  'plantão inexistente');
select pg_temp.act('55555555-5555-5555-5555-555555555555');
select throws_ok($$ select public.request_leave(array[pg_temp.sb(5)], 'other', null) $$, 'P0001',
  'Plantão não encontrado.', 'quem não é do grupo não pede folga no plantão alheio');

select pg_temp.act('22222222-2222-2222-2222-222222222222');
select set_config('t.lv1', public.request_leave(array[pg_temp.sb(5), pg_temp.sb(7)], 'bank_hours', '  Banco de horas  ')::text,
  true);
select is((select status from public.leave_requests where id = current_setting('t.lv1')::uuid), 'pending',
  'pedido nasce pendente');
select is((select note from public.leave_requests where id = current_setting('t.lv1')::uuid), 'Banco de horas',
  'observação sem espaços nas pontas');
select throws_ok($$ select public.request_leave(array[pg_temp.sb(7)], 'other', null) $$, 'P0001',
  'Um dos plantões já está em outro pedido de folga.', 'plantão em pedido pendente não entra em outro');

-- O pedido de troca de outra pessoa que oferece um plantão do pedido de folga (criado depois) expira na aprovação.
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select set_config('t.sw2', public.request_swap(pg_temp.sc(5), '22222222-2222-2222-2222-222222222222',
  array[pg_temp.sb(7)], 'Troca?')::text, true);

select is((select count(*)::int from public.leave_requests), 0, 'colega comum não lê pedidos de folga dos outros');
select pg_temp.act('66666666-6666-6666-6666-666666666666');
select is((select count(*)::int from public.leave_requests), 0, 'outro membro comum também não');
select pg_temp.act('55555555-5555-5555-5555-555555555555');
select is((select count(*)::int from public.leave_requests), 0, 'quem não é do grupo não lê');
select pg_temp.act('44444444-4444-4444-4444-444444444444');
select is((select count(*)::int from public.leave_requests), 0, 'gerente de outro grupo não lê');
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select is((select count(*)::int from public.leave_requests), 1, 'a pessoa lê o próprio pedido');
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select is((select count(*)::int from public.leave_requests), 1, 'o gerente lê o pedido do grupo');

-- ---------------------------------------------------------------------------------------------
-- Decidir: só gerente do grupo; aprovar é atômico
-- ---------------------------------------------------------------------------------------------
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select throws_ok($$ select public.decide_leave(current_setting('t.lv1')::uuid, true, null) $$, 'P0001',
  'Pedido não encontrado.', 'membro comum não decide');
select throws_ok($$ select public.cancel_leave(current_setting('t.lv1')::uuid) $$, 'P0001', 'Pedido não encontrado.',
  'colega não cancela o pedido do outro');
select pg_temp.act('44444444-4444-4444-4444-444444444444');
select throws_ok($$ select public.decide_leave(current_setting('t.lv1')::uuid, true, null) $$, 'P0001',
  'Pedido não encontrado.', 'gerente de outro grupo não decide');
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select throws_ok($$ select public.decide_leave(current_setting('t.lv1')::uuid, true, null) $$, 'P0001',
  'Pedido não encontrado.', 'quem pediu (membro) não aprova o próprio pedido');

select pg_temp.act('11111111-1111-1111-1111-111111111111');
select throws_ok($$ select public.decide_leave(current_setting('t.lv1')::uuid, null, null) $$, 'P0001',
  'Decisão inválida.', 'decisão nula');
select throws_ok($$ select public.decide_leave(gen_random_uuid(), true, null) $$, 'P0001', 'Pedido não encontrado.',
  'pedido inexistente');
select lives_ok($$ select public.decide_leave(current_setting('t.lv1')::uuid, true, ' Aprovado ') $$,
  'o gerente aprova');
select is((select status from public.leave_requests where id = current_setting('t.lv1')::uuid), 'approved',
  'pedido aprovado');
select is((select manager_note from public.leave_requests where id = current_setting('t.lv1')::uuid), 'Aprovado',
  'nota do gerente');
select is((select decided_by from public.leave_requests where id = current_setting('t.lv1')::uuid),
  '11111111-1111-1111-1111-111111111111'::uuid, 'quem decidiu');
select is((select count(*)::int from public.shift_overrides
            where id in (pg_temp.sb(5), pg_temp.sb(7)) and status = 'day_off'), 2, 'os dois plantões viram folga');
select is((select status from public.swap_requests where id = current_setting('t.sw2')::uuid), 'expired',
  'o pedido de troca pendente que envolve o plantão expira');
select throws_ok($$ select public.decide_leave(current_setting('t.lv1')::uuid, true, null) $$, 'P0001',
  'Pedido não está mais pendente.', 'não decide duas vezes');
select throws_ok($$ select public.cancel_leave(current_setting('t.lv1')::uuid) $$, 'P0001', 'Pedido não encontrado.',
  'gerente não cancela pedido alheio (só quem pediu)');

select pg_temp.act('33333333-3333-3333-3333-333333333333');
select is((select status from public.shift_overrides where id = pg_temp.sb(5)), 'day_off',
  'colega vê o plantão como folga (lotação)');
select is((select count(*)::int from public.shift_absences), 0, 'folga não cria registro de falta');
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select throws_ok(
  $$ select public.request_swap(pg_temp.sb(5), '33333333-3333-3333-3333-333333333333', '{}', 'oi') $$,
  'P0001', 'Esse plantão não é seu.', 'plantão de folga não entra em troca'
);
select throws_ok($$ select public.set_shift_absence(pg_temp.sb(5), 'medical_leave', null) $$, 'P0001',
  'Esse plantão já é uma folga.', 'plantão de folga não vira falta/atestado');
reset role;
select ok(not public.has_shift_overlap('22222222-2222-2222-2222-222222222222', pg_temp.at(5, '08:00'),
  pg_temp.at(5, '09:00'), '{}'), 'folga não conta como sobreposição');
set local role authenticated;

-- Aprovação atômica: um plantão mudou de mãos depois do pedido, então nada é gravado.
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select set_config('t.lv2', public.request_leave(array[pg_temp.sb(9), pg_temp.sb(11)], 'personal', null)::text, true);
select set_config('t.sw3', public.request_swap(pg_temp.sb(11), '33333333-3333-3333-3333-333333333333', '{}',
  'Cobre pra mim?')::text, true);
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select lives_ok($$ select public.accept_swap(current_setting('t.sw3')::uuid) $$, 'a Carla aceita cobrir o D+11');
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select throws_ok($$ select public.decide_leave(current_setting('t.lv2')::uuid, true, null) $$, 'P0001',
  'Um dos plantões já começou ou mudou de mãos. Recuse este pedido e peça um novo.',
  'aprovar com plantão que mudou de mãos é recusado');
select is((select status from public.leave_requests where id = current_setting('t.lv2')::uuid), 'pending',
  'o pedido continua pendente');
select is((select count(*)::int from public.shift_overrides where id = pg_temp.sb(9) and status = 'day_off'), 0,
  'atômico: o outro plantão não virou folga');
select lives_ok($$ select public.decide_leave(current_setting('t.lv2')::uuid, false, 'Já foi coberto') $$,
  'o gerente recusa');
select is((select status from public.leave_requests where id = current_setting('t.lv2')::uuid), 'rejected',
  'pedido recusado');
select is((select manager_note from public.leave_requests where id = current_setting('t.lv2')::uuid), 'Já foi coberto',
  'motivo da recusa');
select is((select count(*)::int from public.shift_overrides where id = pg_temp.sb(9) and status = 'day_off'), 0,
  'recusar não mexe nos plantões');

-- Pedido cujo plantão já começou (inserido direto) não pode ser aprovado.
reset role;
insert into public.leave_requests (id, group_id, user_id, shift_ids, reason)
values ('99999999-9999-9999-9999-999999999999', current_setting('t.g1')::uuid,
        '22222222-2222-2222-2222-222222222222', array[pg_temp.sb(-1)], 'other');
set local role authenticated;
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select throws_ok($$ select public.decide_leave('99999999-9999-9999-9999-999999999999', true, null) $$, 'P0001',
  'Um dos plantões já começou ou mudou de mãos. Recuse este pedido e peça um novo.',
  'plantão que já começou não vira folga na aprovação');

-- Cancelar o próprio pedido
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select set_config('t.lv3', public.request_leave(array[pg_temp.sb(13)], 'compensation', null)::text, true);
select lives_ok($$ select public.cancel_leave(current_setting('t.lv3')::uuid) $$, 'a pessoa cancela o pedido pendente');
select is((select status from public.leave_requests where id = current_setting('t.lv3')::uuid), 'cancelled',
  'pedido cancelado');
select throws_ok($$ select public.cancel_leave(current_setting('t.lv3')::uuid) $$, 'P0001',
  'Pedido não está mais pendente.', 'não cancela duas vezes');
select lives_ok($$ select public.request_leave(array[pg_temp.sb(13)], 'compensation', null) $$,
  'plantão de pedido cancelado pode entrar em outro');

-- ---------------------------------------------------------------------------------------------
-- Escrita direta negada; sem login; anon
-- ---------------------------------------------------------------------------------------------
select throws_ok($$ insert into public.shift_absences (shift_id, group_id, user_id, type)
  values ('x', gen_random_uuid(), gen_random_uuid(), 'absence') $$, '42501', null, 'insert direto em shift_absences negado');
select throws_ok($$ update public.shift_absences set type = 'absence' $$, '42501', null,
  'update direto em shift_absences negado');
select throws_ok($$ delete from public.shift_absences $$, '42501', null, 'delete direto em shift_absences negado');
select throws_ok($$ insert into public.leave_requests (group_id, user_id, shift_ids)
  values (gen_random_uuid(), gen_random_uuid(), '{x}') $$, '42501', null, 'insert direto em leave_requests negado');
select throws_ok($$ update public.leave_requests set status = 'approved' $$, '42501', null,
  'update direto em leave_requests negado');
select throws_ok($$ update public.shift_overrides set status = 'absent' $$, '42501', null,
  'o app não altera o status do plantão direto');

select set_config('request.jwt.claims', json_build_object('role', 'authenticated')::text, true);
select throws_ok($$ select public.set_shift_absence('sh_x', 'absence', null) $$, 'P0001', 'Faça login para continuar.',
  'set_shift_absence exige auth.uid()');
select throws_ok($$ select public.clear_shift_absence('sh_x') $$, 'P0001', 'Faça login para continuar.',
  'clear_shift_absence exige auth.uid()');
select throws_ok($$ select public.request_leave(array['sh_x'], 'other', null) $$, 'P0001', 'Faça login para continuar.',
  'request_leave exige auth.uid()');
select throws_ok($$ select public.cancel_leave(gen_random_uuid()) $$, 'P0001', 'Faça login para continuar.',
  'cancel_leave exige auth.uid()');
select throws_ok($$ select public.decide_leave(gen_random_uuid(), true, null) $$, 'P0001',
  'Faça login para continuar.', 'decide_leave exige auth.uid()');

reset role;
set local role anon;
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
select throws_ok($$ select public.set_shift_absence('sh_x', 'absence', null) $$, '42501', null,
  'anon não executa set_shift_absence');
select throws_ok($$ select public.clear_shift_absence('sh_x') $$, '42501', null, 'anon não executa clear_shift_absence');
select throws_ok($$ select public.request_leave(array['sh_x'], 'other', null) $$, '42501', null,
  'anon não executa request_leave');
select throws_ok($$ select public.cancel_leave(gen_random_uuid()) $$, '42501', null, 'anon não executa cancel_leave');
select throws_ok($$ select public.decide_leave(gen_random_uuid(), true, null) $$, '42501', null,
  'anon não executa decide_leave');
select throws_ok($$ select count(*) from public.shift_absences $$, '42501', null, 'anon não lê faltas/atestados');
select throws_ok($$ select count(*) from public.leave_requests $$, '42501', null, 'anon não lê pedidos de folga');

reset role;

select * from finish();

rollback;
