-- Fase 5: trocas (shift_overrides, swap_requests, shift_transfers e RPCs). Roda com: npx supabase test db
-- A = Ana (gerente do G1, faz plantão), B = Beto (membro do G1 e do G2), C = Carla (membro do G1),
-- D = Davi (gerente do G2), E = Eva (sem grupo), F = Fábio (membro do G1, sem trocas).
-- Datas relativas a hoje (America/Sao_Paulo): D+n = n dias depois de hoje. Todas as regras são cycle 48h, 12h de plantão.
--   Ana    G1: D+10 07h, D+12, D+14, D+16...      Beto G1: D+11 07h, D+13, D+15...
--   Carla  G1: D+10 19h, D+12 19h...              Beto G2: D+12 07h, D+14... (sobrepõe os plantões de Ana)
begin;

select plan(132);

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
-- D+n às HH:MM em São Paulo.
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

set local role authenticated;

-- Grupos e membros (cada um entra com a escala já ancorada em datas futuras).
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select set_config('t.g1', public.create_group('Grupo Um', '07:00', '19:00', 1, 1)::text, true);
select set_config('t.code1', (select invite_code from public.groups where id = current_setting('t.g1')::uuid), true);
select public.request_pattern(current_setting('t.g1')::uuid, pg_temp.pat(10, '07:00'));
select pg_temp.act('44444444-4444-4444-4444-444444444444');
select set_config('t.g2', public.create_group('Grupo Dois', '07:00', '19:00', 1, 1, 'rose', false)::text, true);
select set_config('t.code2', (select invite_code from public.groups where id = current_setting('t.g2')::uuid), true);

select pg_temp.act('22222222-2222-2222-2222-222222222222');
select set_config('t.jb1', public.request_join(current_setting('t.code1'), pg_temp.pat(11, '07:00'))::text, true);
select set_config('t.jb2', public.request_join(current_setting('t.code2'), pg_temp.pat(12, '07:00'))::text, true);
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select set_config('t.jc1', public.request_join(current_setting('t.code1'), pg_temp.pat(10, '19:00'))::text, true);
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
-- Ids dos plantões usados nos testes.
select set_config('t.s10', pg_temp.sid(current_setting('t.pa')::uuid, pg_temp.at(10, '07:00')), true);
select set_config('t.s12', pg_temp.sid(current_setting('t.pa')::uuid, pg_temp.at(12, '07:00')), true);
select set_config('t.s14', pg_temp.sid(current_setting('t.pa')::uuid, pg_temp.at(14, '07:00')), true);
select set_config('t.s16', pg_temp.sid(current_setting('t.pa')::uuid, pg_temp.at(16, '07:00')), true);
select set_config('t.s18', pg_temp.sid(current_setting('t.pa')::uuid, pg_temp.at(18, '07:00')), true);
select set_config('t.b11', pg_temp.sid(current_setting('t.pb')::uuid, pg_temp.at(11, '07:00')), true);
select set_config('t.b13', pg_temp.sid(current_setting('t.pb')::uuid, pg_temp.at(13, '07:00')), true);
select set_config('t.c10', pg_temp.sid(current_setting('t.pc')::uuid, pg_temp.at(10, '19:00')), true);
select set_config('t.c12', pg_temp.sid(current_setting('t.pc')::uuid, pg_temp.at(12, '19:00')), true);
select set_config('t.bg2_12', pg_temp.sid(current_setting('t.pbg2')::uuid, pg_temp.at(12, '07:00')), true);

-- ---------------------------------------------------------------------------------------------
-- Existência do plantão: o servidor só aceita plantão que uma regra gera (ou que já tem override)
-- ---------------------------------------------------------------------------------------------
select is(
  (select count(*)::int from public.generated_shift(current_setting('t.s10'))
    where user_id = '11111111-1111-1111-1111-111111111111' and starts_at = pg_temp.at(10, '07:00')
      and ends_at = pg_temp.at(10, '19:00') and period = 'day'),
  1, 'generated_shift acha o plantão gerado (dono, início, fim e turno)'
);
select is(
  (select period from public.generated_shift(current_setting('t.c10'))),
  'night', 'plantão das 19h é noturno'
);
select is(
  (select count(*)::int from public.generated_shift(
     pg_temp.sid(current_setting('t.pa')::uuid, pg_temp.at(11, '07:00')))),
  0, 'dia que a regra não gera (ciclo de 48h) não existe'
);
select is(
  (select count(*)::int from public.generated_shift(
     pg_temp.sid(current_setting('t.pa')::uuid, pg_temp.at(8, '07:00')))),
  0, 'nada antes da âncora'
);
select is((select count(*)::int from public.generated_shift('lixo')), 0, 'id malformado não existe');
select is(
  (select count(*)::int from public.generated_shift('sh_' || current_setting('t.pa') || '_2026133107')),
  0, 'id com data impossível não existe'
);
select is(
  (select count(*)::int from public.generated_shift('sh_' || gen_random_uuid()::text || '_2026120107')),
  0, 'regra inexistente não gera plantão'
);

-- Porte fiel de generateShifts (casos de src/lib/schedule/generate.test.ts), no fuso America/Sao_Paulo.
-- Regras inativas só para exercitar pattern_starts (sem plantão real).
insert into public.schedule_patterns (group_id, user_id, kind, parity, weekdays, start_time, anchor_start, duty_hours,
                                      cycle_hours, label, active, ended_at)
select current_setting('t.g1')::uuid, '11111111-1111-1111-1111-111111111111', v.kind, v.parity, v.weekdays,
       v.start_time::time, v.anchor::timestamptz, 12, 48, v.label, false, '2026-12-02 00:00-03'
from (values
  ('cycle', null, null::int[], '07:00', '2026-12-01 07:00-03', 'g1'),
  ('cycle', null, null::int[], '19:00', '2026-12-01 19:00-03', 'g2'),
  ('cycle', null, null::int[], '07:00', '2026-11-29 07:00-03', 'g3'),
  ('cycle', null, null::int[], '07:00', '2026-12-10 07:00-03', 'g4'),
  ('parity', 'even', null::int[], '19:00', '2026-11-01 00:00-03', 'g5'),
  ('parity', 'odd', null::int[], '19:00', '2026-11-01 00:00-03', 'g6'),
  ('parity', 'even', null::int[], '19:00', '2026-12-10 00:00-03', 'g7'),
  ('weekdays', null, array[1, 3, 5], '07:00', '2026-11-01 00:00-03', 'g8'),
  ('parity', 'even', null::int[], '23:00', '2026-11-01 00:00-03', 'g9')
) as v(kind, parity, weekdays, start_time, anchor, label);

create function pg_temp.starts(p_label text, p_from text, p_to text) returns text language sql as $$
  select coalesce(string_agg(to_char(st at time zone 'America/Sao_Paulo', 'MM-DD HH24:MI'), ',' order by st), '')
    from public.schedule_patterns sp
   cross join lateral public.pattern_starts(sp, p_from::timestamptz, p_to::timestamptz) st
   where sp.label = p_label
$$;
select is(pg_temp.starts('g1', '2026-12-01 00:00-03', '2026-12-08 00:00-03'),
  '12-01 07:00,12-03 07:00,12-05 07:00,12-07 07:00', '12x36 diurno: um plantão a cada 2 dias, 07h');
select is(pg_temp.starts('g2', '2026-12-01 00:00-03', '2026-12-06 00:00-03'),
  '12-01 19:00,12-03 19:00,12-05 19:00', '12x36 noturno: 19h');
select is(pg_temp.starts('g3', '2026-11-28 00:00-03', '2026-12-05 00:00-03'),
  '11-29 07:00,12-01 07:00,12-03 07:00', 'atravessa a virada de mês mantendo o ciclo de 48h');
select is(pg_temp.starts('g4', '2026-12-01 00:00-03', '2026-12-12 00:00-03'), '12-10 07:00', 'não gera antes da âncora');
select is(pg_temp.starts('g5', '2026-12-01 08:00-03', '2027-01-01 00:00-03'),
  '12-02 19:00,12-04 19:00,12-06 19:00,12-08 19:00,12-10 19:00,12-12 19:00,12-14 19:00,12-16 19:00,12-18 19:00,'
  || '12-20 19:00,12-22 19:00,12-24 19:00,12-26 19:00,12-28 19:00,12-30 19:00', 'dias pares em dezembro: 2, 4, ..., 30');
select is(pg_temp.starts('g6', '2026-12-29 08:00-03', '2027-01-04 00:00-03'),
  '12-29 19:00,12-31 19:00,01-01 19:00,01-03 19:00', 'dias ímpares: 31/12 e 01/01 entram (segue o dia do mês)');
select is(pg_temp.starts('g7', '2026-12-01 00:00-03', '2026-12-14 00:00-03'), '12-10 19:00,12-12 19:00',
  'paridade não gera antes da âncora');
select is(pg_temp.starts('g8', '2026-12-01 00:00-03', '2026-12-15 00:00-03'),
  '12-02 07:00,12-04 07:00,12-07 07:00,12-09 07:00,12-11 07:00,12-14 07:00', 'dias fixos da semana: seg, qua, sex');
select is(
  (select count(*)::int from public.schedule_patterns sp
     cross join lateral public.pattern_starts(sp, '2026-12-01 00:00-03', '2026-12-08 00:00-03') st
    where sp.label = 'g9' and st = '2026-12-03 02:00+00'::timestamptz),
  1, 'fuso: dia 2 às 23h em São Paulo é 02h UTC do dia 3 (a paridade segue o dia de São Paulo)'
);
select is(
  (select count(*)::int from public.schedule_patterns sp
     cross join lateral public.pattern_starts(sp, '2026-12-01 00:00-03', '2026-12-08 00:00-03') st
    where sp.label = 'g9' and st = '2026-12-03 23:00+00'::timestamptz),
  0, 'fuso: nenhum início às 23h UTC'
);
select set_config('t.pg9', (select id::text from public.schedule_patterns where label = 'g9'), true);
select is(
  (select count(*)::int from public.generated_shift('sh_' || current_setting('t.pg9') || '_2026120223')),
  0, 'regra inativa só gera plantão que começa antes de ended_at'
);
update public.schedule_patterns set ended_at = '2026-12-31 00:00-03' where label = 'g9';
select is(
  (select starts_at from public.generated_shift('sh_' || current_setting('t.pg9') || '_2026120223')),
  '2026-12-03 02:00+00'::timestamptz, 'id sh_<regra>_2026120223 vale 23h de São Paulo (02h UTC)'
);
select is(
  (select count(*)::int from public.generated_shift('sh_' || current_setting('t.pg9') || '_2027010223')),
  0, '...mas depois de ended_at não'
);
delete from public.schedule_patterns where label like 'g_';

-- ---------------------------------------------------------------------------------------------
-- Pedir troca: validações
-- ---------------------------------------------------------------------------------------------
set local role authenticated;
select pg_temp.act('11111111-1111-1111-1111-111111111111');

select throws_ok(
  $$ select public.request_swap(current_setting('t.s10'), '22222222-2222-2222-2222-222222222222', array[current_setting('t.b11')], '  ') $$,
  'P0001', 'Escreva uma mensagem para a pessoa.', 'mensagem é obrigatória'
);
select throws_ok(
  $$ select public.request_swap(current_setting('t.s10'), '22222222-2222-2222-2222-222222222222', array[current_setting('t.b11')], repeat('x', 501)) $$,
  'P0001', 'Mensagem muito longa (até 500 letras).', 'mensagem até 500 letras'
);
select throws_ok(
  $$ select public.request_swap('sh_x', '22222222-2222-2222-2222-222222222222', '{}', 'oi') $$,
  'P0001', 'Plantão não encontrado.', 'id inexistente'
);
select throws_ok(
  $$ select public.request_swap('sh_' || current_setting('t.pa') || '_' || to_char(pg_temp.at(11, '07:00') at time zone 'America/Sao_Paulo', 'YYYYMMDDHH24'),
       '22222222-2222-2222-2222-222222222222', '{}', 'oi') $$,
  'P0001', 'Plantão não encontrado.', 'dia que a regra não gera não vira pedido'
);
select throws_ok(
  $$ select public.request_swap(current_setting('t.s10'), '11111111-1111-1111-1111-111111111111', '{}', 'oi') $$,
  'P0001', 'Escolha um colega para a troca.', 'não troca consigo mesma'
);
select throws_ok(
  $$ select public.request_swap(current_setting('t.s10'), '44444444-4444-4444-4444-444444444444', '{}', 'oi') $$,
  'P0001', 'Essa pessoa não faz plantão neste grupo.', 'colega de outro grupo (e que só gerencia) não serve'
);
select throws_ok(
  $$ select public.request_swap(current_setting('t.s10'), '22222222-2222-2222-2222-222222222222', array[current_setting('t.c10')], 'oi') $$,
  'P0001', 'Um dos plantões oferecidos não está disponível.', 'data oferecida precisa ser do colega'
);
select throws_ok(
  $$ select public.request_swap(current_setting('t.s10'), '22222222-2222-2222-2222-222222222222', array[current_setting('t.b11'), current_setting('t.b11')], 'oi') $$,
  'P0001', 'Datas oferecidas inválidas.', 'datas oferecidas repetidas'
);
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select throws_ok(
  $$ select public.request_swap(current_setting('t.s10'), '11111111-1111-1111-1111-111111111111', '{}', 'oi') $$,
  'P0001', 'Esse plantão não é seu.', 'não pede troca de plantão alheio'
);
select pg_temp.act('55555555-5555-5555-5555-555555555555');
select throws_ok(
  $$ select public.request_swap(current_setting('t.s10'), '22222222-2222-2222-2222-222222222222', '{}', 'oi') $$,
  'P0001', 'Esse plantão não é seu.', 'quem não é do grupo não pede troca'
);

-- Pedido válido de Ana para Beto (oferece o plantão D+11 dele) e outro de Carla para Beto (mesma data dele).
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select set_config('t.r1', public.request_swap(current_setting('t.s10'), '22222222-2222-2222-2222-222222222222',
  array[current_setting('t.b11')], 'Pode cobrir?')::text, true);
select throws_ok(
  $$ select public.request_swap(current_setting('t.s10'), '22222222-2222-2222-2222-222222222222', '{}', 'oi') $$,
  'P0001', 'Esse plantão já tem um pedido pendente.', 'um pedido pendente por plantão'
);
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select set_config('t.rc', public.request_swap(current_setting('t.c10'), '22222222-2222-2222-2222-222222222222',
  array[current_setting('t.b11')], 'Troca comigo?')::text, true);

-- Leitura dos pedidos: só as duas pessoas e o gerente do grupo.
select is((select count(*)::int from public.swap_requests), 1, 'Carla vê só o pedido dela');
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select is((select count(*)::int from public.swap_requests), 2, 'Beto (alvo) vê os dois pedidos que recebeu');
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select is((select count(*)::int from public.swap_requests), 2, 'Ana (gerente) vê os pedidos do grupo');
select pg_temp.act('66666666-6666-6666-6666-666666666666');
select is((select count(*)::int from public.swap_requests), 0, 'membro de fora do pedido não vê');
select pg_temp.act('44444444-4444-4444-4444-444444444444');
select is((select count(*)::int from public.swap_requests), 0, 'gerente de outro grupo não vê');
select is((select count(*)::int from public.shift_overrides), 0, 'ainda não há plantão alterado');

-- ---------------------------------------------------------------------------------------------
-- Aceite: transacional, escolhendo a data oferecida
-- ---------------------------------------------------------------------------------------------
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select throws_ok(
  $$ select public.accept_swap(current_setting('t.r1')::uuid, current_setting('t.b11')) $$,
  'P0001', 'Pedido não encontrado.', 'só o alvo aceita (terceiro não)'
);
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select throws_ok(
  $$ select public.accept_swap(current_setting('t.r1')::uuid, current_setting('t.b11')) $$,
  'P0001', 'Pedido não encontrado.', 'quem pediu não aceita o próprio pedido'
);
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select throws_ok(
  $$ select public.accept_swap(current_setting('t.r1')::uuid, current_setting('t.b13')) $$,
  'P0001', 'A data escolhida não está entre as oferecidas.', 'a data escolhida precisa estar entre as oferecidas'
);
select is((select count(*)::int from public.shift_overrides), 0, 'aceite recusado não grava nada');
select lives_ok(
  $$ select public.accept_swap(current_setting('t.r1')::uuid, current_setting('t.b11')) $$,
  'o alvo aceita escolhendo a data oferecida'
);
select is(
  (select status from public.swap_requests where id = current_setting('t.r1')::uuid), 'accepted', 'pedido aceito'
);
select is(
  (select accepted_shift_id from public.swap_requests where id = current_setting('t.r1')::uuid),
  current_setting('t.b11'), 'guarda a data escolhida'
);
select is(
  (select assigned_user_id || '|' || status from public.shift_overrides where id = current_setting('t.s10')),
  '22222222-2222-2222-2222-222222222222|swapped', 'o plantão de Ana passou para Beto (swapped)'
);
select is(
  (select assigned_user_id || '|' || status from public.shift_overrides where id = current_setting('t.b11')),
  '11111111-1111-1111-1111-111111111111|swapped', 'o plantão de Beto passou para Ana (swapped)'
);
select is(
  (select count(*)::int from public.shift_transfers where request_id = current_setting('t.r1')::uuid),
  2, 'um evento de cadeia por plantão trocado'
);
select is(
  (select status from public.swap_requests where id = current_setting('t.rc')::uuid), 'expired',
  'o outro pedido pendente que envolvia o plantão de Beto foi invalidado'
);
select throws_ok(
  $$ select public.accept_swap(current_setting('t.rc')::uuid, current_setting('t.b11')) $$,
  'P0001', 'Pedido não está mais pendente.', 'pedido invalidado não é mais aceito'
);
select throws_ok(
  $$ select public.accept_swap(current_setting('t.r1')::uuid, current_setting('t.b11')) $$,
  'P0001', 'Pedido não está mais pendente.', 'não aceita duas vezes'
);

-- Quem vê o quê (T-06 e V-02): plantões alterados todos do grupo; a cadeia só quem está nela e o gerente.
select is((select count(*)::int from public.shift_transfers), 2, 'Beto (na cadeia) vê os eventos');
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select is((select count(*)::int from public.shift_overrides), 2, 'Carla (membro) vê os plantões alterados');
select is((select count(*)::int from public.shift_transfers), 0, 'Carla (fora da cadeia) não vê a cadeia');
select throws_ok(
  $$ select original_user_id from public.shift_overrides $$,
  '42501', null, 'o dono original não é legível por quem consulta a tabela'
);
select pg_temp.act('66666666-6666-6666-6666-666666666666');
select is((select count(*)::int from public.shift_transfers), 0, 'Fábio (fora da cadeia) não vê a cadeia');
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select is((select count(*)::int from public.shift_transfers), 2, 'Ana (na cadeia e gerente) vê a cadeia');
select pg_temp.act('44444444-4444-4444-4444-444444444444');
select is((select count(*)::int from public.shift_overrides), 0, 'outro grupo não vê plantões alterados');
select is((select count(*)::int from public.shift_transfers), 0, 'outro grupo não vê cadeia');
select pg_temp.act('55555555-5555-5555-5555-555555555555');
select is((select count(*)::int from public.shift_overrides), 0, 'quem não tem grupo não vê plantões alterados');

-- ---------------------------------------------------------------------------------------------
-- Sobreposição real em QUALQUER grupo (P-05) e aceite atômico
-- ---------------------------------------------------------------------------------------------
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select set_config('t.r2', public.request_swap(current_setting('t.s12'), '22222222-2222-2222-2222-222222222222',
  '{}', 'Cobre meu D+12?')::text, true);
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select throws_ok(
  $$ select public.accept_swap(current_setting('t.r2')::uuid) $$,
  'P0001', 'Você já tem plantão nesse horário.', 'sobreposição com plantão de OUTRO grupo bloqueia o aceite'
);
select is(
  (select count(*)::int from public.shift_overrides where id = current_setting('t.s12')), 0,
  'aceite que falhou não deixa override'
);
select is(
  (select status from public.swap_requests where id = current_setting('t.r2')::uuid), 'pending',
  '...e o pedido continua pendente'
);
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select lives_ok($$ select public.cancel_swap(current_setting('t.r2')::uuid) $$, 'quem pediu cancela');
select is(
  (select status from public.swap_requests where id = current_setting('t.r2')::uuid), 'cancelled', 'pedido cancelado'
);
select throws_ok(
  $$ select public.cancel_swap(current_setting('t.r2')::uuid) $$,
  'P0001', 'Pedido não está mais pendente.', 'não cancela pedido já encerrado'
);

-- Segunda perna do aceite falha (Beto não pode cobrir D+14 por causa do G2): nada da primeira perna fica.
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select set_config('t.r3', public.request_swap(current_setting('t.b13'), '11111111-1111-1111-1111-111111111111',
  array[current_setting('t.s14')], 'Troca D+13 por D+14?')::text, true);
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select throws_ok(
  $$ select public.accept_swap(current_setting('t.r3')::uuid, current_setting('t.s14')) $$,
  'P0001', 'Quem pediu já tem plantão no horário da data escolhida.', 'sobreposição de quem pediu bloqueia o aceite'
);
select is(
  (select count(*)::int from public.shift_overrides where id in (current_setting('t.b13'), current_setting('t.s14'))),
  0, 'aceite atômico: nenhuma das duas pernas foi gravada'
);
select is((select count(*)::int from public.shift_transfers where request_id = current_setting('t.r3')::uuid), 0,
  '...nem eventos na cadeia');
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select throws_ok(
  $$ select public.reject_swap(current_setting('t.r3')::uuid) $$,
  'P0001', 'Pedido não encontrado.', 'quem pediu não recusa o próprio pedido'
);
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select lives_ok($$ select public.reject_swap(current_setting('t.r3')::uuid) $$, 'o alvo recusa');
select is((select status from public.swap_requests where id = current_setting('t.r3')::uuid), 'rejected', 'recusado');
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select throws_ok(
  $$ select public.cancel_swap(current_setting('t.r3')::uuid) $$,
  'P0001', 'Pedido não está mais pendente.', 'não cancela pedido já recusado'
);

-- ---------------------------------------------------------------------------------------------
-- Desfazer (T-02)
-- ---------------------------------------------------------------------------------------------
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select throws_ok(
  $$ select public.request_undo(current_setting('t.r1')::uuid, 'desfaz') $$,
  'P0001', 'Troca não encontrada.', 'só quem participou da troca pede para desfazer'
);
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select throws_ok(
  $$ select public.request_undo(current_setting('t.r1')::uuid, '') $$,
  'P0001', 'Escreva uma mensagem para a pessoa.', 'desfazer exige mensagem'
);
select set_config('t.ru', public.request_undo(current_setting('t.r1')::uuid, 'Foi engano')::text, true);
select is(
  (select kind || '|' || target_id::text || '|' || (undo_of = current_setting('t.r1')::uuid)::text
     from public.swap_requests where id = current_setting('t.ru')::uuid),
  'undo|22222222-2222-2222-2222-222222222222|true', 'pedido de desfazer vai para a outra pessoa da troca'
);
select throws_ok(
  $$ select public.request_undo(current_setting('t.r1')::uuid, 'de novo') $$,
  'P0001', 'Já existe um pedido pendente para esse plantão.', 'um pedido de desfazer por vez'
);
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select lives_ok($$ select public.accept_swap(current_setting('t.ru')::uuid) $$, 'a outra pessoa aceita desfazer');
select is(
  (select string_agg(assigned_user_id::text || ':' || status, ',' order by starts_at)
     from public.shift_overrides where id in (current_setting('t.s10'), current_setting('t.b11'))),
  '11111111-1111-1111-1111-111111111111:scheduled,22222222-2222-2222-2222-222222222222:scheduled',
  'os dois plantões voltaram aos donos originais (scheduled)'
);
select is(
  (select string_agg(type, ',' order by seq) from public.shift_transfers where shift_id = current_setting('t.s10')),
  'swap,undo', 'a cadeia guarda a troca e o desfazer'
);
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select throws_ok(
  $$ select public.request_undo(current_setting('t.r1')::uuid, 'outra vez') $$,
  'P0001', 'Um dos plantões já mudou de mãos; a troca não pode mais ser desfeita.',
  'troca já desfeita não se desfaz de novo'
);

-- ---------------------------------------------------------------------------------------------
-- Pedir de volta (T-03): cadeia A -> B -> C e Ana pede de volta oferecendo D+16
-- ---------------------------------------------------------------------------------------------
select set_config('t.r5', public.request_swap(current_setting('t.s10'), '22222222-2222-2222-2222-222222222222',
  '{}', 'Cobre pra mim?')::text, true);
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select public.accept_swap(current_setting('t.r5')::uuid);
select set_config('t.r6', public.request_swap(current_setting('t.s10'), '33333333-3333-3333-3333-333333333333',
  '{}', 'Passo pra você')::text, true);
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select public.accept_swap(current_setting('t.r6')::uuid);
select is(
  (select assigned_user_id::text || '|' || status from public.shift_overrides where id = current_setting('t.s10')),
  '33333333-3333-3333-3333-333333333333|swapped', 'o plantão passou de Ana para Beto e para Carla'
);
select throws_ok(
  $$ select public.request_return(current_setting('t.s10'), '{}', 'devolve') $$,
  'P0001', 'Você já está com esse plantão.', 'quem está com o plantão não pede de volta'
);
select pg_temp.act('66666666-6666-6666-6666-666666666666');
select throws_ok(
  $$ select public.request_return(current_setting('t.s10'), '{}', 'devolve') $$,
  'P0001', 'Você não faz parte da cadeia desse plantão.', 'quem nunca teve o plantão não pede de volta'
);
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select throws_ok(
  $$ select public.request_return(current_setting('t.s10'), array[current_setting('t.b11')], 'devolve') $$,
  'P0001', 'Um dos plantões oferecidos não está disponível.', 'a contrapartida precisa ser de quem pede'
);
select throws_ok(
  $$ select public.request_return(current_setting('t.s10'), '{}', '') $$,
  'P0001', 'Escreva uma mensagem para a pessoa.', 'devolver exige mensagem'
);
select set_config('t.r7', public.request_return(current_setting('t.s10'), array[current_setting('t.s16')],
  'Preciso desse plantão de volta')::text, true);
select is(
  (select kind || '|' || target_id::text || '|' || requester_shift_id from public.swap_requests
    where id = current_setting('t.r7')::uuid),
  'return|33333333-3333-3333-3333-333333333333|' || current_setting('t.s10'),
  'o pedido vai para quem está com o plantão hoje'
);
select throws_ok(
  $$ select public.request_return(current_setting('t.s10'), '{}', 'de novo') $$,
  'P0001', 'Já existe um pedido pendente para esse plantão.', 'um pedido por plantão'
);
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select lives_ok(
  $$ select public.accept_swap(current_setting('t.r7')::uuid, current_setting('t.s16')) $$,
  'quem está com o plantão aceita devolver e escolhe a contrapartida'
);
select is(
  (select string_agg(assigned_user_id::text || ':' || status, ',' order by starts_at)
     from public.shift_overrides where id in (current_setting('t.s10'), current_setting('t.s16'))),
  '11111111-1111-1111-1111-111111111111:scheduled,33333333-3333-3333-3333-333333333333:swapped',
  'o plantão volta a Ana (scheduled) e a contrapartida passa a Carla'
);
select is(
  (select string_agg(type, ',' order by seq) from public.shift_transfers where shift_id = current_setting('t.s10')),
  'swap,undo,cover,cover,return', 'a cadeia completa do plantão'
);
select is(
  (select string_agg(type, ',' order by seq) from public.shift_transfers where shift_id = current_setting('t.s16')),
  'swap', 'a contrapartida registra uma troca'
);

-- Cadeia: quem está nela e o gerente leem; quem não está, não (T-06). O gerente Ana está na cadeia de s10, então a
-- troca Beto/Carla de D+13/D+12 serve para provar que o gerente lê mesmo sem estar nela.
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select set_config('t.r8', public.request_swap(current_setting('t.b13'), '33333333-3333-3333-3333-333333333333',
  array[current_setting('t.c12')], 'Troca D+13 por D+12 noite')::text, true);
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select lives_ok($$ select public.accept_swap(current_setting('t.r8')::uuid, current_setting('t.c12')) $$,
  'troca entre Beto e Carla aceita');
select is((select count(*)::int from public.shift_transfers where shift_id = current_setting('t.b13')), 1,
  'Carla lê a cadeia do plantão em que está');
select pg_temp.act('66666666-6666-6666-6666-666666666666');
select is((select count(*)::int from public.shift_transfers where shift_id = current_setting('t.b13')), 0,
  'Fábio não lê essa cadeia');
select is((select count(*)::int from public.shift_overrides where id = current_setting('t.b13')), 1,
  '...mas vê que o plantão mudou de mãos (lotação)');
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select is((select count(*)::int from public.shift_transfers where shift_id = current_setting('t.b13')), 1,
  'a gerente lê a cadeia mesmo sem estar nela');
select pg_temp.act('44444444-4444-4444-4444-444444444444');
select is((select count(*)::int from public.shift_transfers where shift_id = current_setting('t.b13')), 0,
  'gerente de outro grupo não lê');

-- ---------------------------------------------------------------------------------------------
-- Antecedência (T-05), plantão iniciado, expiração e regra que deixou de existir (P-02)
-- ---------------------------------------------------------------------------------------------
reset role;
-- Regra inativa de Ana com plantões em +10h e +58h (válidos, ended_at em +3 dias) e em +106h (depois de ended_at).
insert into public.schedule_patterns (group_id, user_id, kind, start_time, anchor_start, duty_hours, cycle_hours, label,
                                      active, ended_at)
values (current_setting('t.g1')::uuid, '11111111-1111-1111-1111-111111111111', 'cycle', '00:00',
        now() + interval '10 hours', 6, 48, 'proxima', false, now() + interval '3 days'),
       (current_setting('t.g1')::uuid, '11111111-1111-1111-1111-111111111111', 'cycle', '00:00',
        now() - interval '2 hours', 6, 480, 'iniciada', false, now() + interval '1 day');
select set_config('t.pnear', (select id::text from public.schedule_patterns where label = 'proxima'), true);
select set_config('t.pstart', (select id::text from public.schedule_patterns where label = 'iniciada'), true);
select set_config('t.near', pg_temp.sid(current_setting('t.pnear')::uuid, now() + interval '10 hours'), true);
select set_config('t.near58', pg_temp.sid(current_setting('t.pnear')::uuid, now() + interval '58 hours'), true);
select set_config('t.near106', pg_temp.sid(current_setting('t.pnear')::uuid, now() + interval '106 hours'), true);
select set_config('t.started', pg_temp.sid(current_setting('t.pstart')::uuid, now() - interval '2 hours'), true);
select is((select count(*)::int from public.generated_shift(current_setting('t.near58'))), 1,
  'regra inativa gera plantão que começa antes de ended_at');
select is((select count(*)::int from public.generated_shift(current_setting('t.near106'))), 0,
  '...e não o que começa depois');

set local role authenticated;
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select throws_ok(
  $$ select public.request_swap(current_setting('t.near'), '22222222-2222-2222-2222-222222222222', '{}', 'urgente') $$,
  'P0001', 'Só dá para mudar um plantão com mais de 48 h de antecedência.', 'antecedência mínima do grupo no pedido'
);
select throws_ok(
  $$ select public.request_swap(current_setting('t.started'), '22222222-2222-2222-2222-222222222222', '{}', 'tarde') $$,
  'P0001', 'Esse plantão já começou.', 'plantão iniciado nunca'
);
select throws_ok(
  $$ select public.request_swap(current_setting('t.near106'), '22222222-2222-2222-2222-222222222222', '{}', 'x') $$,
  'P0001', 'Plantão não encontrado.', 'plantão depois do fim da regra não existe'
);
reset role;
update public.groups set min_change_notice_hours = 0 where id = current_setting('t.g1')::uuid;
set local role authenticated;
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select set_config('t.rn', public.request_swap(current_setting('t.near'), '22222222-2222-2222-2222-222222222222',
  '{}', 'sem antecedência exigida')::text, true);
select is((select count(*)::int from public.swap_requests where id = current_setting('t.rn')::uuid), 1,
  'sem antecedência exigida o pedido passa');
reset role;
update public.groups set min_change_notice_hours = 48 where id = current_setting('t.g1')::uuid;
set local role authenticated;
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select throws_ok(
  $$ select public.accept_swap(current_setting('t.rn')::uuid) $$,
  'P0001', 'Só dá para mudar um plantão com mais de 48 h de antecedência.', 'antecedência revalidada no aceite'
);
reset role;
update public.swap_requests set expires_at = now() - interval '1 minute' where id = current_setting('t.rn')::uuid;
set local role authenticated;
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select lives_ok($$ select public.expire_swap_requests() $$, 'expire_swap_requests roda para quem tem sessão');
select is((select status from public.swap_requests where id = current_setting('t.rn')::uuid), 'expired',
  'pedido cujo plantão já começou expira');
select throws_ok(
  $$ select public.accept_swap(current_setting('t.rn')::uuid) $$,
  'P0001', 'Pedido não está mais pendente.', 'pedido expirado não é aceito'
);

-- P-02: a regra de Ana muda; o plantão que teve troca continua existindo, o futuro sem troca some.
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select public.request_pattern(current_setting('t.g1')::uuid,
  '{"kind":"parity","parity":"even","startTime":"07:00","dutyHours":12,"label":"Dias pares"}'::jsonb);
reset role;
select is(
  (select has_override::text || '|' || assigned_user_id::text from public.shift_state(current_setting('t.s10'))),
  'true|11111111-1111-1111-1111-111111111111', 'plantão com troca continua existindo depois que a regra mudou'
);
select is((select count(*)::int from public.generated_shift(current_setting('t.s18'))), 0,
  'plantão futuro sem troca da regra antiga deixa de existir');

-- ---------------------------------------------------------------------------------------------
-- Escrita direta é bloqueada; sem sessão; anon
-- ---------------------------------------------------------------------------------------------
set local role authenticated;
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select throws_ok(
  $$ insert into public.swap_requests (group_id, kind, requester_id, target_id, requester_shift_id, message, expires_at)
     values (current_setting('t.g1')::uuid, 'swap', '11111111-1111-1111-1111-111111111111',
             '22222222-2222-2222-2222-222222222222', 'x', 'm', now()) $$,
  '42501', null, 'authenticated não insere pedido direto'
);
select throws_ok(
  $$ update public.shift_overrides set assigned_user_id = '11111111-1111-1111-1111-111111111111' $$,
  '42501', null, 'authenticated não altera plantão direto'
);
select throws_ok(
  $$ insert into public.shift_transfers (shift_id, group_id, seq, type, from_user_id, to_user_id)
     values (current_setting('t.s10'), current_setting('t.g1')::uuid, 99, 'swap',
             '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222') $$,
  '42501', null, 'authenticated não escreve na cadeia'
);
select throws_ok(
  $$ delete from public.swap_requests $$,
  '42501', null, 'authenticated não apaga pedido'
);
select throws_ok(
  $$ select public.generated_shift(current_setting('t.s10')) $$,
  '42501', null, 'helpers internos não são executáveis pelo app'
);
select throws_ok(
  $$ select public.lock_shift_overrides(array[current_setting('t.s10')]) $$,
  '42501', null, 'lock_shift_overrides é interno'
);
select throws_ok(
  $$ select public.apply_shift_transfer(current_setting('t.s10'), 'swap', '22222222-2222-2222-2222-222222222222', null) $$,
  '42501', null, 'apply_shift_transfer é interno (ninguém passa plantão sem pedido aceito)'
);

select set_config('request.jwt.claims', json_build_object('role', 'authenticated')::text, true);
select throws_ok(
  $$ select public.request_swap('sh_x', gen_random_uuid(), '{}', 'oi') $$,
  'P0001', 'Faça login para continuar.', 'request_swap exige auth.uid()'
);
select throws_ok($$ select public.request_undo(gen_random_uuid(), 'oi') $$, 'P0001', 'Faça login para continuar.',
  'request_undo exige auth.uid()');
select throws_ok($$ select public.request_return('sh_x', '{}', 'oi') $$, 'P0001', 'Faça login para continuar.',
  'request_return exige auth.uid()');
select throws_ok($$ select public.accept_swap(gen_random_uuid()) $$, 'P0001', 'Faça login para continuar.',
  'accept_swap exige auth.uid()');
select throws_ok($$ select public.reject_swap(gen_random_uuid()) $$, 'P0001', 'Faça login para continuar.',
  'reject_swap exige auth.uid()');
select throws_ok($$ select public.cancel_swap(gen_random_uuid()) $$, 'P0001', 'Faça login para continuar.',
  'cancel_swap exige auth.uid()');

reset role;
set local role anon;
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
select throws_ok($$ select public.request_swap('sh_x', gen_random_uuid(), '{}', 'oi') $$, '42501', null,
  'anon não executa request_swap');
select throws_ok($$ select public.request_undo(gen_random_uuid(), 'oi') $$, '42501', null,
  'anon não executa request_undo');
select throws_ok($$ select public.request_return('sh_x', '{}', 'oi') $$, '42501', null,
  'anon não executa request_return');
select throws_ok($$ select public.accept_swap(gen_random_uuid()) $$, '42501', null, 'anon não executa accept_swap');
select throws_ok($$ select public.reject_swap(gen_random_uuid()) $$, '42501', null, 'anon não executa reject_swap');
select throws_ok($$ select public.cancel_swap(gen_random_uuid()) $$, '42501', null, 'anon não executa cancel_swap');
select throws_ok($$ select public.expire_swap_requests() $$, '42501', null, 'anon não executa expire_swap_requests');
select throws_ok($$ select count(*) from public.swap_requests $$, '42501', null, 'anon não lê pedidos');
select throws_ok($$ select count(*) from public.shift_overrides $$, '42501', null, 'anon não lê plantões alterados');
select throws_ok($$ select count(*) from public.shift_transfers $$, '42501', null, 'anon não lê a cadeia');

reset role;

select * from finish();

rollback;
