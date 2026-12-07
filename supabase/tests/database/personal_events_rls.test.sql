-- Fase 4: agenda pessoal (public.personal_events). V-01: só o dono lê e mexe; colega e gerente do mesmo grupo
-- não veem nada. Roda com: npx supabase test db
-- A = Ana (gerente do G1), B = Beto (membro do G1), C = Clara (sem grupo).
begin;

select plan(21);

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.email,
       json_build_object('full_name', u.email)::jsonb, now(), now()
from (values
  ('11111111-1111-1111-1111-111111111111', 'ana@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'beto@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'clara@example.test')
) as u(id, email);

create function pg_temp.act(u text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true)
$$;

select ok(
  (select relrowsecurity from pg_class where oid = 'public.personal_events'::regclass),
  'RLS está ligado em public.personal_events'
);

select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef and p.prosrc ilike '%personal_events%'
      -- Fase 9: só a limpeza do próprio usuário ao desligar o Google (apaga os `source = 'google'` dele; não lê nada).
      and p.proname not in ('google_purge', 'set_google_options')),
  0, 'nenhuma função security definer lê personal_events (só a limpeza do Google apaga os importados do próprio usuário)'
);

set local role authenticated;

-- Ana cria o G1; Beto entra como membro.
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select set_config('t.g1', public.create_group('Grupo Um', '07:00', '19:00', 1, 1)::text, true);
select set_config('t.code1', (select invite_code from public.groups where id = current_setting('t.g1')::uuid), true);
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select set_config('t.rb', public.request_join(current_setting('t.code1'),
  '{"kind":"cycle","startTime":"07:00","anchorStart":"2026-12-01T10:00:00Z","dutyHours":12,"cycleHours":48,"label":"12x36"}'::jsonb)::text, true);
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select public.decide_join_request(current_setting('t.rb')::uuid, true);

-- Beto cria um compromisso (user_id vem do token) e Ana outro.
select pg_temp.act('22222222-2222-2222-2222-222222222222');
insert into public.personal_events (id, title, starts_at, ends_at, note)
values ('b0000000-0000-0000-0000-000000000001', 'Consulta do Beto', '2026-12-10T13:00:00Z', '2026-12-10T14:00:00Z', 'segredo');

select is(
  (select user_id from public.personal_events where id = 'b0000000-0000-0000-0000-000000000001'),
  '22222222-2222-2222-2222-222222222222'::uuid, 'user_id do compromisso é o de quem criou'
);
select is(
  (select source from public.personal_events where id = 'b0000000-0000-0000-0000-000000000001'),
  'manual', 'source padrão é manual'
);
select is((select count(*)::int from public.personal_events), 1, 'Beto vê o próprio compromisso');

select pg_temp.act('11111111-1111-1111-1111-111111111111');
insert into public.personal_events (id, title, starts_at, ends_at, all_day)
values ('a0000000-0000-0000-0000-000000000001', 'Curso da Ana', '2026-12-11T00:00:00Z', '2026-12-11T23:59:00Z', true);

-- Gerente do mesmo grupo não vê o de Beto.
select is((select count(*)::int from public.personal_events), 1, 'Ana (gerente) vê só o próprio compromisso');
select is(
  (select count(*)::int from public.personal_events where user_id = '22222222-2222-2222-2222-222222222222'),
  0, 'gerente do grupo não vê compromisso de membro'
);
select is(
  (select count(*)::int from public.personal_events where id = 'b0000000-0000-0000-0000-000000000001'),
  0, 'gerente não lê o compromisso de Beto nem pelo id'
);

-- Colega (Beto) também não vê o da Ana.
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select is(
  (select count(*)::int from public.personal_events where user_id = '11111111-1111-1111-1111-111111111111'),
  0, 'colega do grupo não vê compromisso do gerente'
);

-- group_people continua devolvendo só id, nome e foto.
select is(
  (select pg_get_function_result('public.group_people()'::regprocedure)),
  'TABLE(id uuid, full_name text, avatar_url text)',
  'group_people devolve só id, nome e foto'
);

-- Quem não é dono não edita nem apaga.
with u as (
  update public.personal_events set title = 'Invadido' where id = 'a0000000-0000-0000-0000-000000000001' returning 1
)
select is((select count(*)::int from u), 0, 'update em compromisso alheio afeta 0 linhas');

with d as (
  delete from public.personal_events where id = 'a0000000-0000-0000-0000-000000000001' returning 1
)
select is((select count(*)::int from d), 0, 'delete em compromisso alheio afeta 0 linhas');

-- Não dá para criar em nome de outra pessoa nem com source google (sem grant de coluna).
select throws_ok(
  $$ insert into public.personal_events (user_id, title, starts_at, ends_at)
     values ('11111111-1111-1111-1111-111111111111', 'Em nome da Ana', '2026-12-12T10:00:00Z', '2026-12-12T11:00:00Z') $$,
  '42501', null, 'não cria compromisso em nome de outra pessoa'
);
select throws_ok(
  $$ insert into public.personal_events (title, starts_at, ends_at, source)
     values ('Fingindo Google', '2026-12-12T10:00:00Z', '2026-12-12T11:00:00Z', 'google') $$,
  '42501', null, 'o app não cria compromisso com source google'
);

-- Restrições.
select throws_ok(
  $$ insert into public.personal_events (title, starts_at, ends_at)
     values ('Fim antes do início', '2026-12-12T11:00:00Z', '2026-12-12T10:00:00Z') $$,
  '23514', null, 'fim precisa ser depois do início'
);
select throws_ok(
  $$ insert into public.personal_events (title, starts_at, ends_at)
     values (repeat('x', 121), '2026-12-12T10:00:00Z', '2026-12-12T11:00:00Z') $$,
  '23514', null, 'título passa de 120 caracteres'
);
select throws_ok(
  $$ insert into public.personal_events (title, starts_at, ends_at, note)
     values ('Nota grande', '2026-12-12T10:00:00Z', '2026-12-12T11:00:00Z', repeat('x', 501)) $$,
  '23514', null, 'nota passa de 500 caracteres'
);

-- O dono edita e apaga o seu.
with u as (
  update public.personal_events set title = 'Consulta remarcada' where id = 'b0000000-0000-0000-0000-000000000001' returning 1
)
select is((select count(*)::int from u), 1, 'dono edita o próprio compromisso');

with d as (
  delete from public.personal_events where id = 'b0000000-0000-0000-0000-000000000001' returning 1
)
select is((select count(*)::int from d), 1, 'dono apaga o próprio compromisso');

-- Quem não tem grupo não vê nada; anônimo não tem acesso.
select pg_temp.act('33333333-3333-3333-3333-333333333333');
select is((select count(*)::int from public.personal_events), 0, 'usuário sem compromissos vê zero linhas');

reset role;
set local role anon;
select throws_ok($$ select * from public.personal_events $$, '42501', null, 'anônimo não lê personal_events');

select * from finish();
rollback;
