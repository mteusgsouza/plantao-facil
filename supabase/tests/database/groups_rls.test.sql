-- RLS e RPCs de grupos (Fase 2). Roda com: npx supabase test db
-- A = Ana (cria o grupo, gerente), B = Beto (vira membro), C = Carla (estranha), D = Davi (pede para entrar).
begin;

select plan(59);

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'authenticated', 'authenticated',
   'ana@example.test', '{"full_name":"Ana Teste"}'::jsonb, now(), now()),
  ('00000000-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222', 'authenticated', 'authenticated',
   'beto@example.test', '{"full_name":"Beto Teste"}'::jsonb, now(), now()),
  ('00000000-0000-0000-0000-000000000000', '33333333-3333-3333-3333-333333333333', 'authenticated', 'authenticated',
   'carla@example.test', '{"full_name":"Carla Teste"}'::jsonb, now(), now()),
  ('00000000-0000-0000-0000-000000000000', '44444444-4444-4444-4444-444444444444', 'authenticated', 'authenticated',
   'davi@example.test', '{"full_name":"Davi Teste"}'::jsonb, now(), now());

select ok(
  (select bool_and(relrowsecurity) from pg_class
    where oid in ('public.groups'::regclass, 'public.group_members'::regclass,
                  'public.group_join_requests'::regclass)),
  'RLS está ligado nas 3 tabelas'
);

-- ===== A cria grupos =====
set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', '11111111-1111-1111-1111-111111111111', 'role', 'authenticated')::text, true);

select set_config('t.gid',
  public.create_group('Maternidade Odete Valadares', '07:00', '19:00', 2, 3)::text, true);
select set_config('t.code', (select invite_code from public.groups where id = current_setting('t.gid')::uuid), true);

select is(
  (select role from public.group_members
    where group_id = current_setting('t.gid')::uuid and user_id = '11111111-1111-1111-1111-111111111111'),
  'manager',
  'criador vira gerente'
);

select matches(current_setting('t.code'), '^MOV-[0-9]{4}$', 'código no formato XXX-0000 com as iniciais');

select set_config('t.gx', public.create_group('Ágora Ímpar', '07:00', '19:00', 1, 1)::text, true);
select matches(
  (select invite_code from public.groups where id = current_setting('t.gx')::uuid),
  '^AI-[0-9]{4}$',
  'iniciais sem acento'
);

select set_config('t.gx', public.create_group('Hospital de São José', '07:00', '19:00', 1, 1)::text, true);
select matches(
  (select invite_code from public.groups where id = current_setting('t.gx')::uuid),
  '^HSJ-[0-9]{4}$',
  'palavras com até 2 letras são ignoradas'
);

select set_config('t.gx', public.create_group('a b', '07:00', '19:00', 1, 1)::text, true);
select matches(
  (select invite_code from public.groups where id = current_setting('t.gx')::uuid),
  '^GRP-[0-9]{4}$',
  'sem palavras válidas usa GRP'
);

select throws_ok(
  $$ select public.create_group('   ', '07:00', '19:00', 1, 1) $$,
  'P0001', 'Informe o nome do grupo (até 80 letras).', 'nome vazio é recusado'
);

select is(
  (select min_staff_day * 10 + min_staff_night from public.groups where id = current_setting('t.gid')::uuid),
  23,
  'lotação mínima gravada'
);

-- ===== C (estranha) não vê nada =====
select set_config('request.jwt.claims',
  json_build_object('sub', '33333333-3333-3333-3333-333333333333', 'role', 'authenticated')::text, true);

select is((select count(*) from public.groups where id = current_setting('t.gid')::uuid), 0::bigint,
  'não membro não vê o grupo');
select is((select count(*) from public.group_members where group_id = current_setting('t.gid')::uuid), 0::bigint,
  'não membro não vê os membros');
select is((select count(*) from public.groups), 0::bigint, 'estranha não vê grupo nenhum');

select throws_ok(
  $$ select public.cancel_join_request(gen_random_uuid()) $$,
  'P0001', 'Pedido não encontrado.', 'cancelar pedido inexistente falha'
);

-- group_people: só ela mesma.
select results_eq(
  $$ select id from public.group_people() $$,
  $$ values ('33333333-3333-3333-3333-333333333333'::uuid) $$,
  'group_people de quem não tem grupo devolve só a própria pessoa'
);

-- ===== D busca e pede para entrar =====
select set_config('request.jwt.claims',
  json_build_object('sub', '44444444-4444-4444-4444-444444444444', 'role', 'authenticated')::text, true);

select results_eq(
  $$ select name, color, day_start, night_start, timezone, member_count, manager_name
       from public.find_group_by_invite('  ' || lower(current_setting('t.code')) || ' ') $$,
  $$ values ('Maternidade Odete Valadares'::text, 'teal'::text, '07:00'::time, '19:00'::time,
             'America/Sao_Paulo'::text, 1, 'Ana Teste'::text) $$,
  'find_group_by_invite acha com caixa/espaços diferentes e traz horários, fuso, contagem e gerente'
);

select is((select count(*) from public.find_group_by_invite('ZZZ-0000')), 0::bigint, 'código errado não acha');

select throws_ok(
  $$ select public.request_join('ZZZ-0000', '{"kind":"x"}'::jsonb) $$,
  'P0001', 'Nenhum grupo com esse código.', 'pedido com código errado falha'
);

select throws_ok(
  $$ select public.request_join(current_setting('t.code'), '[1,2]'::jsonb) $$,
  'P0001', 'Escala inválida.', 'pedido com escala que não é objeto falha'
);

select set_config('t.r1',
  public.request_join(' ' || lower(current_setting('t.code')), '{"kind":"weekly"}'::jsonb)::text, true);
select ok(current_setting('t.r1') <> '', 'D pediu para entrar');

select is((select count(*) from public.groups where id = current_setting('t.gid')::uuid), 1::bigint,
  'quem pediu entrada enxerga o grupo');
select is((select count(*) from public.group_members where group_id = current_setting('t.gid')::uuid), 0::bigint,
  'quem pediu entrada ainda não vê os membros');
select is((select count(*) from public.group_join_requests where id = current_setting('t.r1')::uuid), 1::bigint,
  'dono vê o próprio pedido');

select ok(
  exists (select 1 from public.group_people() where id = '11111111-1111-1111-1111-111111111111'),
  'quem pediu entrada enxerga o gerente em group_people'
);

-- Pedido duplicado cancela o anterior.
select set_config('t.r2',
  public.request_join(current_setting('t.code'), '{"kind":"weekly","v":2}'::jsonb)::text, true);
select is((select status from public.group_join_requests where id = current_setting('t.r1')::uuid),
  'cancelled', 'pedido duplicado cancela o anterior');
select is((select status from public.group_join_requests where id = current_setting('t.r2')::uuid),
  'pending', 'o novo pedido fica pendente');

-- ===== C não vê o pedido de D =====
select set_config('request.jwt.claims',
  json_build_object('sub', '33333333-3333-3333-3333-333333333333', 'role', 'authenticated')::text, true);
select is((select count(*) from public.group_join_requests), 0::bigint, 'terceiro não vê pedidos de entrada');
select throws_ok(
  $$ select public.cancel_join_request(current_setting('t.r2')::uuid) $$,
  'P0001', 'Pedido não encontrado.', 'terceiro não cancela pedido alheio'
);
select throws_ok(
  $$ select public.decide_join_request(current_setting('t.r2')::uuid, true) $$,
  'P0001', 'Pedido não encontrado.', 'terceiro não decide pedido alheio'
);

-- ===== B pede, A aprova =====
select set_config('request.jwt.claims',
  json_build_object('sub', '22222222-2222-2222-2222-222222222222', 'role', 'authenticated')::text, true);
select set_config('t.rb', public.request_join(current_setting('t.code'), '{"kind":"weekly"}'::jsonb)::text, true);

select set_config('request.jwt.claims',
  json_build_object('sub', '11111111-1111-1111-1111-111111111111', 'role', 'authenticated')::text, true);

select is((select count(*) from public.group_join_requests where group_id = current_setting('t.gid')::uuid
            and status = 'pending'), 2::bigint, 'gerente vê os pedidos pendentes (B e D)');

select ok(
  exists (select 1 from public.group_people() where id = '44444444-4444-4444-4444-444444444444'),
  'gerente enxerga em group_people quem pediu entrada'
);

select public.decide_join_request(current_setting('t.rb')::uuid, true);
select is(
  (select role from public.group_members
    where group_id = current_setting('t.gid')::uuid and user_id = '22222222-2222-2222-2222-222222222222'),
  'member', 'aprovar cria membro ativo com papel member'
);
select is((select status from public.group_join_requests where id = current_setting('t.rb')::uuid),
  'approved', 'pedido aprovado');

-- ===== B (membro comum) =====
select set_config('request.jwt.claims',
  json_build_object('sub', '22222222-2222-2222-2222-222222222222', 'role', 'authenticated')::text, true);

select throws_ok(
  $$ select public.decide_join_request(current_setting('t.r2')::uuid, true) $$,
  'P0001', 'Pedido não encontrado.', 'membro comum não decide pedido'
);
select throws_ok(
  $$ select public.set_member_role(current_setting('t.gid')::uuid, '22222222-2222-2222-2222-222222222222', 'manager') $$,
  'P0001', 'Apenas gerentes podem mudar papéis.', 'membro não muda papel'
);
select is((select count(*) from public.group_members where group_id = current_setting('t.gid')::uuid), 2::bigint,
  'membro vê os membros do grupo');
select ok(
  exists (select 1 from public.group_people() where id = '11111111-1111-1111-1111-111111111111')
  and not exists (select 1 from public.group_people() where id = '33333333-3333-3333-3333-333333333333'),
  'group_people mostra colegas e não mostra estranho'
);

with u as (
  update public.groups set name = 'Invadido' where id = current_setting('t.gid')::uuid returning 1
)
select is((select count(*) from u), 0::bigint, 'membro não faz update em groups');

select throws_ok(
  $$ insert into public.group_members (group_id, user_id, role)
     values (current_setting('t.gid')::uuid, '33333333-3333-3333-3333-333333333333', 'manager') $$,
  '42501', null, 'insert direto em group_members é negado'
);
select throws_ok(
  $$ insert into public.group_join_requests (group_id, user_id, pattern)
     values (current_setting('t.gid')::uuid, '22222222-2222-2222-2222-222222222222', '{}'::jsonb) $$,
  '42501', null, 'insert direto em group_join_requests é negado'
);
select throws_ok(
  $$ insert into public.groups (name, invite_code) values ('Direto', 'XXX-0000') $$,
  '42501', null, 'insert direto em groups é negado'
);
select throws_ok(
  $$ delete from public.groups where id = current_setting('t.gid')::uuid $$,
  '42501', null, 'delete direto em groups é negado'
);

-- ===== A: recusa D, update de colunas, papéis =====
select set_config('request.jwt.claims',
  json_build_object('sub', '11111111-1111-1111-1111-111111111111', 'role', 'authenticated')::text, true);

select public.decide_join_request(current_setting('t.r2')::uuid, false, ' Escala incompleta ');
select is(
  (select status || '|' || note from public.group_join_requests where id = current_setting('t.r2')::uuid),
  'rejected|Escala incompleta', 'recusar grava status e motivo'
);
select is(
  (select count(*) from public.group_members
    where group_id = current_setting('t.gid')::uuid and user_id = '44444444-4444-4444-4444-444444444444'),
  0::bigint, 'recusar não cria membro'
);
select throws_ok(
  $$ select public.decide_join_request(current_setting('t.r2')::uuid, true) $$,
  'P0001', 'Pedido não está mais pendente.', 'pedido já decidido não decide de novo'
);

with u as (
  update public.groups set name = 'Maternidade (editada)', min_staff_day = 3
   where id = current_setting('t.gid')::uuid returning 1
)
select is((select count(*) from u), 1::bigint, 'gerente edita colunas permitidas de groups');

select throws_ok(
  $$ update public.groups set invite_code = 'ABC-1234' where id = current_setting('t.gid')::uuid $$,
  '42501', null, 'gerente não muda invite_code'
);
select throws_ok(
  $$ update public.groups set created_by = '22222222-2222-2222-2222-222222222222'
      where id = current_setting('t.gid')::uuid $$,
  '42501', null, 'gerente não muda created_by'
);

select throws_ok(
  $$ select public.set_member_role(current_setting('t.gid')::uuid, '11111111-1111-1111-1111-111111111111', 'member') $$,
  'P0001', 'O grupo precisa de pelo menos um gerente.', 'último gerente não se rebaixa'
);
select throws_ok(
  $$ select public.set_member_role(current_setting('t.gid')::uuid, '33333333-3333-3333-3333-333333333333', 'member') $$,
  'P0001', 'Essa pessoa não é membro do grupo.', 'alvo precisa ser membro'
);
select throws_ok(
  $$ select public.set_member_role(current_setting('t.gid')::uuid, '22222222-2222-2222-2222-222222222222', 'chefe') $$,
  'P0001', 'Papel inválido.', 'papel inválido é recusado'
);

select public.set_member_role(current_setting('t.gid')::uuid, '22222222-2222-2222-2222-222222222222', 'manager');
select public.set_member_role(current_setting('t.gid')::uuid, '11111111-1111-1111-1111-111111111111', 'member');
select is(
  (select string_agg(role, ',' order by user_id) from public.group_members
    where group_id = current_setting('t.gid')::uuid),
  'member,manager', 'com outro gerente, o primeiro pode se rebaixar'
);

-- ===== D cancela o próprio pedido =====
select set_config('request.jwt.claims',
  json_build_object('sub', '44444444-4444-4444-4444-444444444444', 'role', 'authenticated')::text, true);
select set_config('t.r3', public.request_join(current_setting('t.code'), '{"kind":"weekly"}'::jsonb)::text, true);
select public.cancel_join_request(current_setting('t.r3')::uuid);
select is((select status from public.group_join_requests where id = current_setting('t.r3')::uuid),
  'cancelled', 'dono cancela o próprio pedido');
select throws_ok(
  $$ select public.cancel_join_request(current_setting('t.r3')::uuid) $$,
  'P0001', 'Pedido não está mais pendente.', 'só cancela pedido pendente'
);

-- ===== Sem sessão (JWT sem sub) =====
select set_config('request.jwt.claims', json_build_object('role', 'authenticated')::text, true);
select throws_ok(
  $$ select public.create_group('Sem login', '07:00', '19:00', 1, 1) $$,
  'P0001', 'Faça login para continuar.', 'RPC exige auth.uid()'
);
select throws_ok(
  $$ select * from public.group_people() $$,
  'P0001', 'Faça login para continuar.', 'group_people exige auth.uid()'
);
select throws_ok(
  $$ select public.generate_invite_code('Qualquer') $$,
  '42501', null, 'authenticated não executa o gerador de código'
);

-- ===== anon =====
reset role;
set local role anon;
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);

select throws_ok(
  $$ select public.create_group('Anon', '07:00', '19:00', 1, 1) $$,
  '42501', null, 'anon não executa create_group'
);
select throws_ok(
  $$ select * from public.find_group_by_invite('MOV-0000') $$,
  '42501', null, 'anon não executa find_group_by_invite'
);
select throws_ok(
  $$ select * from public.group_people() $$,
  '42501', null, 'anon não executa group_people'
);
select throws_ok(
  $$ select count(*) from public.groups $$,
  '42501', null, 'anon não lê groups'
);

reset role;

select * from finish();

rollback;
