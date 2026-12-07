-- A-19: o job `google-sync` só fica ativo enquanto houver agenda conectada; anon/authenticated não mexem nisso.
-- Roda com: npx supabase test db
begin;

select plan(9);

create extension if not exists pg_cron;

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
create function pg_temp.job_active() returns boolean language sql as $$
  select active from cron.job where jobname = 'google-sync'
$$;

-- Sem o job, nada quebra.
select lives_ok($$ select public.google_sync_cron_refresh() $$, 'sem job: refresh não faz nada');

select cron.schedule('google-sync', '* * * * *', 'select 1');
select public.google_sync_cron_refresh();
select is(pg_temp.job_active(), false, 'ninguém conectado: job desativado');

set local role authenticated;
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select public.save_google_connection('refresh-token-ana');
select pg_temp.act('22222222-2222-2222-2222-222222222222');
select public.save_google_connection('refresh-token-beto');
reset role;
select is(pg_temp.job_active(), true, 'conectou: job ativado');

set local role authenticated;
select pg_temp.act('11111111-1111-1111-1111-111111111111');
select public.disconnect_google();
reset role;
select is(pg_temp.job_active(), true, 'Ana desligou, Beto ainda conectado: job continua ativo');

update public.google_integrations set status = 'error'
 where user_id = '22222222-2222-2222-2222-222222222222';
select is(pg_temp.job_active(), false, 'Beto em erro, ninguém conectado: job desativado');

update public.google_integrations set status = 'connected'
 where user_id = '22222222-2222-2222-2222-222222222222';
select is(pg_temp.job_active(), true, 'voltou a conectar: job ativado');

delete from public.google_integrations;
select is(pg_temp.job_active(), false, 'integrações apagadas: job desativado');

select ok(not has_function_privilege('authenticated', 'public.google_sync_cron_refresh()', 'execute'),
          'authenticated não executa google_sync_cron_refresh');
select ok(not has_function_privilege('anon', 'public.google_sync_cron_refresh()', 'execute'),
          'anon não executa google_sync_cron_refresh');

select * from finish();
rollback;
