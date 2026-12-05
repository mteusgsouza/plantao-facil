-- Fase 3: escalas (schedule_patterns, pattern_requests e RPCs). Roda com: npx supabase test db
-- A = Ana (gerente do G1, faz plantão), B = Beto (membro do G1), D = Davi (gerente do G2, outro grupo),
-- E = Eva (entra no G1 com escala inválida), F = Fábio (gerente só de gestão do G3).
begin;

select plan(47);

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.email,
       json_build_object('full_name', u.email)::jsonb, now(), now()
from (values
  ('11111111-1111-1111-1111-111111111111', 'ana@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'beto@example.test'),
  ('44444444-4444-4444-4444-444444444444', 'davi@example.test'),
  ('55555555-5555-5555-5555-555555555555', 'eva@example.test'),
  ('66666666-6666-6666-6666-666666666666', 'fabio@example.test')
) as u(id, email);

create function pg_temp.act(u text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true)
$$;

set local role authenticated;

-- Grupos: G1 (Ana), G2 (Davi), G3 (Fábio, só gestão).
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select set_config('t.g1', public.create_group('Grupo Um', '07:00', '19:00', 1, 1)::text, true);
select set_config('t.code1', (select invite_code from public.groups where id = current_setting('t.g1')::uuid), true);
select pg_temp.act('44444444-4444-4444-4444-444444444444');
select set_config('t.g2', public.create_group('Grupo Dois', '07:00', '19:00', 1, 1)::text, true);
select pg_temp.act('66666666-6666-6666-6666-666666666666');
select set_config('t.g3', public.create_group('Grupo Tres', '07:00', '19:00', 1, 1, 'teal', false)::text, true);

-- B pede para entrar no G1 com escala 12x36; E com escala inválida.
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select set_config('t.rb', public.request_join(current_setting('t.code1'),
  '{"kind":"cycle","startTime":"07:00","anchorStart":"2026-12-01T10:00:00Z","dutyHours":12,"cycleHours":48,"label":"12x36"}'::jsonb)::text, true);
select pg_temp.act('55555555-5555-5555-5555-555555555555');
select set_config('t.re', public.request_join(current_setting('t.code1'), '{"kind":"weekly"}'::jsonb)::text, true);

-- Aprovação de entrada cria a regra ativa.
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select public.decide_join_request(current_setting('t.rb')::uuid, true);
select public.decide_join_request(current_setting('t.re')::uuid, true);

select is(
  (select count(*)::int from public.schedule_patterns
    where group_id = current_setting('t.g1')::uuid and user_id = '22222222-2222-2222-2222-222222222222' and active),
  1, 'aprovar entrada cria a regra ativa do membro'
);
select is(
  (select kind || '|' || duty_hours::text || '|' || cycle_hours::text || '|' || label || '|' || start_time::text
     from public.schedule_patterns
    where group_id = current_setting('t.g1')::uuid and user_id = '22222222-2222-2222-2222-222222222222'),
  'cycle|12|48|12x36|07:00:00', 'regra criada com os campos do pedido de entrada'
);
select is(
  (select created_by from public.schedule_patterns
    where group_id = current_setting('t.g1')::uuid and user_id = '22222222-2222-2222-2222-222222222222'),
  '11111111-1111-1111-1111-111111111111'::uuid, 'created_by é quem aprovou'
);
select is(
  (select count(*)::int from public.group_members
    where group_id = current_setting('t.g1')::uuid and user_id = '55555555-5555-5555-5555-555555555555'),
  1, 'entrada com escala inválida ainda aprova o membro'
);
select is(
  (select count(*)::int from public.schedule_patterns
    where group_id = current_setting('t.g1')::uuid and user_id = '55555555-5555-5555-5555-555555555555'),
  0, '...mas sem regra'
);

-- Gerente que faz plantão aplica direto; a anterior é desativada.
select is(
  (public.request_pattern(current_setting('t.g1')::uuid,
    '{"kind":"parity","parity":"even","startTime":"19:00","dutyHours":12,"label":"Dias pares"}'::jsonb) ->> 'applied')::boolean,
  true, 'gerente que faz plantão aplica direto'
);
select is(
  (select anchor_start from public.schedule_patterns
    where group_id = current_setting('t.g1')::uuid and user_id = '11111111-1111-1111-1111-111111111111' and active),
  date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo',
  'sem anchorStart: início de hoje em São Paulo'
);
select public.request_pattern(current_setting('t.g1')::uuid,
  '{"kind":"weekdays","weekdays":[3,1,1],"startTime":"07:00","dutyHours":12,"label":"Seg, qua"}'::jsonb);
select is(
  (select count(*)::int from public.schedule_patterns
    where group_id = current_setting('t.g1')::uuid and user_id = '11111111-1111-1111-1111-111111111111'),
  2, 'mudança do gerente mantém a regra antiga (inativa)'
);
select is(
  (select count(*)::int from public.schedule_patterns
    where group_id = current_setting('t.g1')::uuid and user_id = '11111111-1111-1111-1111-111111111111' and active),
  1, 'só uma regra ativa por pessoa e grupo'
);
select is(
  (select count(*)::int from public.schedule_patterns
    where group_id = current_setting('t.g1')::uuid and user_id = '11111111-1111-1111-1111-111111111111'
      and not active and ended_at is not null and ended_at <= now()),
  1, 'regra trocada guarda ended_at'
);
select is(
  (select count(*)::int from public.schedule_patterns
    where group_id = current_setting('t.g1')::uuid and user_id = '11111111-1111-1111-1111-111111111111'
      and active and ended_at is null),
  1, 'regra ativa não tem ended_at'
);
select is(
  (select weekdays from public.schedule_patterns
    where group_id = current_setting('t.g1')::uuid and user_id = '11111111-1111-1111-1111-111111111111' and active),
  array[1, 3], 'dias da semana normalizados (sem repetição, em ordem)'
);

-- Membro cria pedido pendente; novo pedido cancela o anterior; a regra atual continua.
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select is(
  (public.request_pattern(current_setting('t.g1')::uuid,
    '{"kind":"parity","parity":"odd","startTime":"07:00","dutyHours":12,"label":"Dias ímpares"}'::jsonb) ->> 'applied')::boolean,
  false, 'membro não aplica direto: cria pedido'
);
select set_config('t.pr1', (select id::text from public.pattern_requests
  where group_id = current_setting('t.g1')::uuid and user_id = '22222222-2222-2222-2222-222222222222' and status = 'pending'), true);
select set_config('t.pr2',
  (public.request_pattern(current_setting('t.g1')::uuid,
    '{"kind":"cycle","startTime":"19:00","anchorStart":"2026-12-02T22:00:00Z","dutyHours":12,"cycleHours":48,"label":"12x36 noite"}'::jsonb) ->> 'id'), true);
select is(
  (select status from public.pattern_requests where id = current_setting('t.pr1')::uuid),
  'cancelled', 'novo pedido cancela o pendente anterior'
);
select is(
  (select label from public.schedule_patterns
    where group_id = current_setting('t.g1')::uuid and user_id = '22222222-2222-2222-2222-222222222222' and active),
  '12x36', 'até a aprovação a regra antiga continua valendo'
);

-- Leitura: membro vê as regras de todo o grupo; pedidos só os próprios.
select is(
  (select count(*)::int from public.schedule_patterns where group_id = current_setting('t.g1')::uuid and active),
  2, 'membro vê as regras ativas de todos do grupo (Ana e Beto)'
);
select is(
  (select count(*)::int from public.pattern_requests where status = 'pending'),
  1, 'membro vê o próprio pedido pendente'
);

-- Outro grupo não enxerga nada do G1.
select pg_temp.act('44444444-4444-4444-4444-444444444444');
select is((select count(*)::int from public.schedule_patterns), 0, 'gerente de outro grupo não vê regras do G1');
select is((select count(*)::int from public.pattern_requests), 0, 'gerente de outro grupo não vê pedidos do G1');
select throws_ok(
  format($$ select public.decide_pattern_request(%L::uuid, true) $$, current_setting('t.pr2')),
  'P0001', 'Pedido não encontrado.', 'gerente de outro grupo não decide pedido do G1'
);
select throws_ok(
  format($$ select public.cancel_pattern_request(%L::uuid) $$, current_setting('t.pr2')),
  'P0001', 'Pedido não encontrado.', 'só o dono cancela (outro grupo)'
);

-- Quem decide: membro comum não; gerente do grupo sim.
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select throws_ok(
  format($$ select public.decide_pattern_request(%L::uuid, true) $$, current_setting('t.pr2')),
  'P0001', 'Pedido não encontrado.', 'membro comum não decide o próprio pedido'
);

select pg_temp.act('11111111-1111-1111-1111-111111111111');
select is(
  (select count(*)::int from public.pattern_requests where group_id = current_setting('t.g1')::uuid),
  2, 'gerente vê os pedidos do grupo'
);
select throws_ok(
  format($$ select public.cancel_pattern_request(%L::uuid) $$, current_setting('t.pr2')),
  'P0001', 'Pedido não encontrado.', 'só o dono cancela (gerente não cancela pedido alheio)'
);
select public.decide_pattern_request(current_setting('t.pr2')::uuid, true);
select is(
  (select label from public.schedule_patterns
    where group_id = current_setting('t.g1')::uuid and user_id = '22222222-2222-2222-2222-222222222222' and active),
  '12x36 noite', 'aprovar aplica a regra do pedido'
);
select is(
  (select count(*)::int from public.schedule_patterns
    where group_id = current_setting('t.g1')::uuid and user_id = '22222222-2222-2222-2222-222222222222'),
  2, 'regra anterior fica inativa'
);
select is(
  (select status || '|' || (decided_by = '11111111-1111-1111-1111-111111111111')::text
     from public.pattern_requests where id = current_setting('t.pr2')::uuid),
  'approved|true', 'pedido aprovado registra quem decidiu'
);
select throws_ok(
  format($$ select public.decide_pattern_request(%L::uuid, false) $$, current_setting('t.pr2')),
  'P0001', 'Pedido não está mais pendente.', 'não decide duas vezes'
);

-- Recusa com motivo: a regra não muda.
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select set_config('t.pr3',
  (public.request_pattern(current_setting('t.g1')::uuid,
    '{"kind":"parity","parity":"even","startTime":"07:00","dutyHours":12,"label":"Dias pares"}'::jsonb) ->> 'id'), true);
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select public.decide_pattern_request(current_setting('t.pr3')::uuid, false, ' Falta gente ');
select is(
  (select status || '|' || note from public.pattern_requests where id = current_setting('t.pr3')::uuid),
  'rejected|Falta gente', 'recusar guarda o motivo'
);
select is(
  (select label from public.schedule_patterns
    where group_id = current_setting('t.g1')::uuid and user_id = '22222222-2222-2222-2222-222222222222' and active),
  '12x36 noite', 'recusar não muda a regra'
);

-- Dono cancela o próprio pedido.
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select set_config('t.pr4',
  (public.request_pattern(current_setting('t.g1')::uuid,
    '{"kind":"parity","parity":"odd","startTime":"07:00","dutyHours":12,"label":"Dias ímpares"}'::jsonb) ->> 'id'), true);
select public.cancel_pattern_request(current_setting('t.pr4')::uuid);
select is(
  (select status from public.pattern_requests where id = current_setting('t.pr4')::uuid),
  'cancelled', 'dono cancela o próprio pedido'
);

-- Validação do jsonb e quem não é membro.
select throws_ok(
  $$ select public.request_pattern(current_setting('t.g1')::uuid,
     '{"kind":"cycle","startTime":"07:00","dutyHours":60,"cycleHours":72,"label":"x"}'::jsonb) $$,
  'P0001', 'A duração do plantão deve ficar entre 1 e 48 horas.', 'duração fora da faixa'
);
select throws_ok(
  $$ select public.request_pattern(current_setting('t.g1')::uuid,
     '{"kind":"weekdays","weekdays":[9],"startTime":"07:00","dutyHours":12,"label":"x"}'::jsonb) $$,
  'P0001', 'Escolha os dias da semana da escala.', 'dia da semana inválido'
);
select throws_ok(
  $$ select public.request_pattern(current_setting('t.g1')::uuid,
     '{"kind":"cycle","startTime":"25:00","dutyHours":12,"label":"x"}'::jsonb) $$,
  'P0001', 'Horário de início inválido.', 'horário inválido'
);
select pg_temp.act('44444444-4444-4444-4444-444444444444');
select throws_ok(
  $$ select public.request_pattern(current_setting('t.g1')::uuid,
     '{"kind":"cycle","startTime":"07:00","dutyHours":12,"cycleHours":48,"label":"x"}'::jsonb) $$,
  'P0001', 'Você não é membro deste grupo.', 'quem não é do grupo não pede escala nele'
);

-- Gerente só de gestão não tem escala.
select pg_temp.act('66666666-6666-6666-6666-666666666666');
select throws_ok(
  format($$ select public.request_pattern(%L::uuid,
     '{"kind":"cycle","startTime":"07:00","dutyHours":12,"cycleHours":48,"label":"x"}'::jsonb) $$, current_setting('t.g3')),
  'P0001', 'Quem só gerencia o grupo não tem escala de plantão.', 'gerente só de gestão não tem escala'
);

-- set_my_on_duty(false) desativa a regra ativa do gerente.
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select public.set_my_on_duty(current_setting('t.g1')::uuid, false);
select is(
  (select count(*)::int from public.schedule_patterns
    where group_id = current_setting('t.g1')::uuid and user_id = '11111111-1111-1111-1111-111111111111' and active),
  0, 'set_my_on_duty(false) desativa a regra ativa'
);
select is(
  (select count(*)::int from public.schedule_patterns
    where group_id = current_setting('t.g1')::uuid and user_id = '11111111-1111-1111-1111-111111111111'
      and not active and ended_at is null),
  0, 'set_my_on_duty(false) preenche ended_at'
);
select is(
  (select count(*)::int from public.schedule_patterns
    where group_id = current_setting('t.g1')::uuid and user_id = '22222222-2222-2222-2222-222222222222'
      and not active and ended_at is not null),
  1, 'regra de membro substituída por aprovação guarda ended_at'
);
select is(
  (select count(*)::int from public.schedule_patterns
    where group_id = current_setting('t.g1')::uuid and user_id = '22222222-2222-2222-2222-222222222222' and active),
  1, '...sem mexer na regra dos outros'
);

-- Escrita direta é bloqueada.
select throws_ok(
  $$ insert into public.schedule_patterns (group_id, user_id, kind, start_time, anchor_start, duty_hours, label)
     values (current_setting('t.g1')::uuid, '11111111-1111-1111-1111-111111111111', 'cycle', '07:00', now(), 12, 'x') $$,
  '42501', null, 'authenticated não insere regra direto'
);
select throws_ok(
  $$ update public.pattern_requests set status = 'approved' $$,
  '42501', null, 'authenticated não altera pedido direto'
);

-- Sem sessão.
select set_config('request.jwt.claims', json_build_object('role', 'authenticated')::text, true);
select throws_ok(
  $$ select public.request_pattern(gen_random_uuid(), '{}'::jsonb) $$,
  'P0001', 'Faça login para continuar.', 'request_pattern exige auth.uid()'
);

-- anon
reset role;
set local role anon;
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
select throws_ok(
  $$ select public.request_pattern(gen_random_uuid(), '{}'::jsonb) $$,
  '42501', null, 'anon não executa request_pattern'
);
select throws_ok(
  $$ select public.decide_pattern_request(gen_random_uuid(), true) $$,
  '42501', null, 'anon não executa decide_pattern_request'
);
select throws_ok(
  $$ select public.cancel_pattern_request(gen_random_uuid()) $$,
  '42501', null, 'anon não executa cancel_pattern_request'
);
select throws_ok(
  $$ select count(*) from public.schedule_patterns $$,
  '42501', null, 'anon não lê regras'
);

reset role;

select * from finish();

rollback;
