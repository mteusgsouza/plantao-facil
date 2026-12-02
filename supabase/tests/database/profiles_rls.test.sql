-- RLS e trigger de public.profiles (regras A-07/A-08). Roda com: npx supabase test db
begin;

select plan(12);

-- Dois usuários no Auth; o trigger on_auth_user_created deve criar os perfis.
insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'authenticated', 'authenticated',
   'ana@example.test', '{"full_name":"Ana Teste","avatar_url":"https://example.test/ana.png"}'::jsonb, now(), now()),
  ('00000000-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222', 'authenticated', 'authenticated',
   'beto@example.test', '{"full_name":"Beto Teste","avatar_url":"https://example.test/beto.png"}'::jsonb, now(), now());

select ok(
  (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass),
  'RLS está ligado em public.profiles'
);

select results_eq(
  $$ select full_name, avatar_url, email from public.profiles where id = '11111111-1111-1111-1111-111111111111' $$,
  $$ values ('Ana Teste'::text, 'https://example.test/ana.png'::text, 'ana@example.test'::text) $$,
  'trigger criou o perfil de A com nome, foto e e-mail do metadado'
);

select results_eq(
  $$ select full_name, avatar_url, email from public.profiles where id = '22222222-2222-2222-2222-222222222222' $$,
  $$ values ('Beto Teste'::text, 'https://example.test/beto.png'::text, 'beto@example.test'::text) $$,
  'trigger criou o perfil de B com nome, foto e e-mail do metadado'
);

-- Simula o usuário A logado.
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select set_config(
  'request.jwt.claims',
  json_build_object('sub', '11111111-1111-1111-1111-111111111111', 'role', 'authenticated')::text,
  true
);

select is(
  (select count(*) from public.profiles where id in (
    '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')),
  1::bigint,
  'A enxerga só uma linha de perfil'
);

select is(
  (select id from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  '11111111-1111-1111-1111-111111111111'::uuid,
  'a linha que A enxerga é a própria'
);

select is(
  (select count(*) from public.profiles where id = '22222222-2222-2222-2222-222222222222'),
  0::bigint,
  'A não enxerga o perfil de B'
);

-- UPDATE com RETURNING só pode estar num WITH de nível superior (não dentro de subselect).
with u as (
  update public.profiles set full_name = 'Invadido' where id = '22222222-2222-2222-2222-222222222222' returning 1
)
select is((select count(*) from u), 0::bigint, 'update no perfil de B afeta 0 linhas');

-- UPDATE com RETURNING só pode estar num WITH de nível superior (não dentro de subselect).
with u as (
  update public.profiles set full_name = 'Ana Editada' where id = '11111111-1111-1111-1111-111111111111' returning 1
)
select is((select count(*) from u), 1::bigint, 'update no próprio perfil afeta 1 linha');

select throws_ok(
  $$ insert into public.profiles (id, full_name) values (gen_random_uuid(), 'Direto') $$,
  '42501',
  null,
  'insert direto em profiles é negado'
);

-- Volta ao privilégio total para conferir o estado real das linhas.
reset role;

select is(
  (select full_name from public.profiles where id = '22222222-2222-2222-2222-222222222222'),
  'Beto Teste',
  'o nome de B não mudou'
);

select is(
  (select full_name from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  'Ana Editada',
  'o nome de A foi atualizado'
);

-- Anônimo não lê nada.
set local role anon;
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);

select is(
  (select count(*) from public.profiles),
  0::bigint,
  'anon enxerga 0 perfis'
);

reset role;

select * from finish();

rollback;
