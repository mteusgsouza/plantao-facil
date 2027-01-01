-- Storage das fotos de perfil (A-30): cada pessoa mexe só no próprio `avatar.jpg`. Roda com: npx supabase test db
begin;

select plan(15);

select results_eq(
  $$ select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'avatars' $$,
  $$ values (true, 204800::bigint, array['image/jpeg']) $$,
  'bucket avatars é público, só JPEG, até 200 KB'
);

insert into auth.users (instance_id, id, aud, role, email, created_at, updated_at)
values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
   'foto-a@example.test', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-000000000002', 'authenticated', 'authenticated',
   'foto-b@example.test', now(), now());

-- Foto de B, já no bucket.
insert into storage.objects (bucket_id, name)
values ('avatars', 'aaaaaaaa-0000-4000-8000-000000000002/avatar.jpg');

-- O Storage bloqueia DELETE direto por SQL; a API liga esta opção. Aqui ela só vale dentro desta transação, para as
-- policies de delete serem testadas.
select set_config('storage.allow_delete_query', 'true', true);

set local role authenticated;
select set_config(
  'request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000001', 'role', 'authenticated')::text,
  true
);

select lives_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('avatars', 'aaaaaaaa-0000-4000-8000-000000000001/avatar.jpg') $$,
  'A envia a própria foto'
);

select results_eq(
  $$ select name from storage.objects where bucket_id = 'avatars' $$,
  $$ values ('aaaaaaaa-0000-4000-8000-000000000001/avatar.jpg'::text) $$,
  'A só enxerga a própria foto'
);

with u as (
  update storage.objects set metadata = '{"v":2}'::jsonb
  where bucket_id = 'avatars' and name = 'aaaaaaaa-0000-4000-8000-000000000001/avatar.jpg' returning 1
)
select is((select count(*) from u), 1::bigint, 'A troca a própria foto');

with u as (
  update storage.objects set metadata = '{"v":2}'::jsonb
  where bucket_id = 'avatars' and name = 'aaaaaaaa-0000-4000-8000-000000000002/avatar.jpg' returning 1
)
select is((select count(*) from u), 0::bigint, 'A não altera a foto de B');

select throws_ok(
  $$ update storage.objects set name = 'aaaaaaaa-0000-4000-8000-000000000001/outra.jpg'
     where bucket_id = 'avatars' and name = 'aaaaaaaa-0000-4000-8000-000000000001/avatar.jpg' $$,
  '42501', null, 'A não renomeia a própria foto'
);

select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('avatars', 'aaaaaaaa-0000-4000-8000-000000000002/avatar2.jpg') $$,
  '42501', null, 'A não grava na pasta de B'
);

select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('avatars', 'aaaaaaaa-0000-4000-8000-000000000001/outra.jpg') $$,
  '42501', null, 'A não grava outro nome na própria pasta'
);

with d as (
  delete from storage.objects
  where bucket_id = 'avatars' and name = 'aaaaaaaa-0000-4000-8000-000000000002/avatar.jpg' returning 1
)
select is((select count(*) from d), 0::bigint, 'A não apaga a foto de B');

with d as (
  delete from storage.objects
  where bucket_id = 'avatars' and name = 'aaaaaaaa-0000-4000-8000-000000000001/avatar.jpg' returning 1
)
select is((select count(*) from d), 1::bigint, 'A apaga a própria foto');

set local role anon;
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);

select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('avatars', 'aaaaaaaa-0000-4000-8000-000000000001/avatar.jpg') $$,
  '42501', null, 'anon não grava'
);

select is((select count(*) from storage.objects where bucket_id = 'avatars'), 0::bigint, 'anon não lista fotos');

with u as (update storage.objects set metadata = '{}'::jsonb where bucket_id = 'avatars' returning 1)
select is((select count(*) from u), 0::bigint, 'anon não altera');

with d as (delete from storage.objects where bucket_id = 'avatars' returning 1)
select is((select count(*) from d), 0::bigint, 'anon não apaga');

reset role;

-- Apagar a conta não é impedido pelo arquivo (ele fica e precisa ser apagado à parte: README).
select lives_ok(
  $$ delete from auth.users where id = 'aaaaaaaa-0000-4000-8000-000000000002' $$,
  'usuário com foto pode ser apagado'
);

select * from finish();

rollback;
