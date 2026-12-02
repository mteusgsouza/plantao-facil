-- G-09: gerente só de gestão (on_duty). Roda com: npx supabase test db
-- A = Ana (cria o grupo só gerenciando), B = Beto (membro).
begin;

select plan(14);

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'authenticated', 'authenticated',
   'ana@example.test', '{"full_name":"Ana Teste"}'::jsonb, now(), now()),
  ('00000000-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222', 'authenticated', 'authenticated',
   'beto@example.test', '{"full_name":"Beto Teste"}'::jsonb, now(), now());

set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', '11111111-1111-1111-1111-111111111111', 'role', 'authenticated')::text, true);

-- Padrão: quem cria faz plantão.
select set_config('t.g0', public.create_group('Grupo Padrão', '07:00', '19:00', 1, 1)::text, true);
select is(
  (select on_duty from public.group_members
    where group_id = current_setting('t.g0')::uuid and user_id = '11111111-1111-1111-1111-111111111111'),
  true, 'create_group sem p_on_duty: criador faz plantão'
);

-- Só gestão.
select set_config('t.gid', public.create_group('Grupo Gestão', '07:00', '19:00', 1, 1, 'teal', false)::text, true);
select is(
  (select on_duty from public.group_members
    where group_id = current_setting('t.gid')::uuid and user_id = '11111111-1111-1111-1111-111111111111'),
  false, 'create_group com p_on_duty false: criador só gerencia'
);
select is(
  (select role from public.group_members
    where group_id = current_setting('t.gid')::uuid and user_id = '11111111-1111-1111-1111-111111111111'),
  'manager', 'criador só de gestão continua gerente'
);

-- B entra como membro.
select set_config('t.code', (select invite_code from public.groups where id = current_setting('t.gid')::uuid), true);
select set_config('request.jwt.claims',
  json_build_object('sub', '22222222-2222-2222-2222-222222222222', 'role', 'authenticated')::text, true);
select set_config('t.rb',
  public.request_join(current_setting('t.code'), '{"kind":"weekly"}'::jsonb)::text, true);
select set_config('request.jwt.claims',
  json_build_object('sub', '11111111-1111-1111-1111-111111111111', 'role', 'authenticated')::text, true);
select public.decide_join_request(current_setting('t.rb')::uuid, true);

select is(
  (select on_duty from public.group_members
    where group_id = current_setting('t.gid')::uuid and user_id = '22222222-2222-2222-2222-222222222222'),
  true, 'membro aprovado faz plantão'
);

-- Membro não consegue deixar de fazer plantão.
select set_config('request.jwt.claims',
  json_build_object('sub', '22222222-2222-2222-2222-222222222222', 'role', 'authenticated')::text, true);
select throws_ok(
  $$ select public.set_my_on_duty(current_setting('t.gid')::uuid, false) $$,
  'P0001', 'Só gerentes podem deixar de fazer plantão.', 'membro não faz set_my_on_duty(false)'
);
select throws_ok(
  $$ select public.set_my_on_duty(gen_random_uuid(), true) $$,
  'P0001', 'Você não é membro deste grupo.', 'não membro não mexe em on_duty'
);

-- Check no banco: membro com on_duty false é impossível (mesmo fora das RPCs).
reset role;
select throws_ok(
  $$ update public.group_members set on_duty = false
      where group_id = current_setting('t.gid')::uuid and user_id = '22222222-2222-2222-2222-222222222222' $$,
  '23514', null, 'check impede membro com on_duty false'
);
set local role authenticated;

-- Gerente liga e desliga o próprio.
select set_config('request.jwt.claims',
  json_build_object('sub', '11111111-1111-1111-1111-111111111111', 'role', 'authenticated')::text, true);
select public.set_my_on_duty(current_setting('t.gid')::uuid, true);
select is(
  (select on_duty from public.group_members
    where group_id = current_setting('t.gid')::uuid and user_id = '11111111-1111-1111-1111-111111111111'),
  true, 'gerente liga o próprio plantão'
);
select public.set_my_on_duty(current_setting('t.gid')::uuid, false);
select is(
  (select on_duty from public.group_members
    where group_id = current_setting('t.gid')::uuid and user_id = '11111111-1111-1111-1111-111111111111'),
  false, 'gerente desliga o próprio plantão'
);

-- Só afeta o próprio vínculo.
select is(
  (select on_duty from public.group_members
    where group_id = current_setting('t.gid')::uuid and user_id = '22222222-2222-2222-2222-222222222222'),
  true, 'set_my_on_duty não mexe no vínculo dos outros'
);

-- Rebaixar volta on_duty para true: B vira gerente, A (só gestão) é rebaixada.
select public.set_member_role(current_setting('t.gid')::uuid, '22222222-2222-2222-2222-222222222222', 'manager');
select public.set_member_role(current_setting('t.gid')::uuid, '11111111-1111-1111-1111-111111111111', 'member');
select is(
  (select role || '|' || on_duty::text from public.group_members
    where group_id = current_setting('t.gid')::uuid and user_id = '11111111-1111-1111-1111-111111111111'),
  'member|true', 'rebaixar a membro volta on_duty para true'
);

-- Sem sessão.
select set_config('request.jwt.claims', json_build_object('role', 'authenticated')::text, true);
select throws_ok(
  $$ select public.set_my_on_duty(current_setting('t.gid')::uuid, true) $$,
  'P0001', 'Faça login para continuar.', 'set_my_on_duty exige auth.uid()'
);

-- anon
reset role;
set local role anon;
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
select throws_ok(
  $$ select public.set_my_on_duty(gen_random_uuid(), true) $$,
  '42501', null, 'anon não executa set_my_on_duty'
);
select throws_ok(
  $$ select public.create_group('Anon', '07:00', '19:00', 1, 1, 'teal', false) $$,
  '42501', null, 'anon não executa create_group (nova assinatura)'
);

reset role;

select * from finish();

rollback;
