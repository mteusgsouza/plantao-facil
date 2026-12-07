-- A-18: trava por usuário na sincronização com o Google (google_try_lock / google_unlock) e o cron que pula quem
-- está travado. Roda com: npx supabase test db
begin;

select plan(11);

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'authenticated',
        'authenticated', 'ana@example.test', '{"full_name":"Ana"}'::jsonb, now(), now());

set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', '11111111-1111-1111-1111-111111111111', 'role', 'authenticated')::text, true);
select public.save_google_connection('refresh-token-ana');
reset role;

select is(public.google_try_lock('11111111-1111-1111-1111-111111111111'), true, 'primeira rodada pega a trava');
select ok((select next_sync_at > now() + interval '14 minutes' from public.google_integrations),
          'pegar a trava empurra a próxima rodada do cron em 15 min');
select is(public.google_try_lock('11111111-1111-1111-1111-111111111111'), false, 'segunda rodada simultânea não pega');

update public.google_integrations set next_sync_at = now() - interval '1 minute';
select is((select count(*)::int from public.google_claim_due(50)), 0, 'cron não reivindica quem está travado');

select public.google_unlock('11111111-1111-1111-1111-111111111111');
select is((select sync_lock_until from public.google_integrations), null, 'unlock solta a trava');
select is((select count(*)::int from public.google_claim_due(50)), 1, 'solto e vencido: cron reivindica');
select is(public.google_try_lock('11111111-1111-1111-1111-111111111111'), true, 'depois de soltar, pega de novo');

update public.google_integrations set sync_lock_until = now() - interval '1 second';
select is(public.google_try_lock('11111111-1111-1111-1111-111111111111'), true, 'trava vencida não prende ninguém');

update public.google_integrations set status = 'disconnected', sync_lock_until = null;
select is(public.google_try_lock('11111111-1111-1111-1111-111111111111'), false, 'desconectado não sincroniza');

select ok(not has_function_privilege('authenticated', 'public.google_try_lock(uuid, int)', 'execute'),
          'app não executa google_try_lock');
select ok(not has_column_privilege('authenticated', 'public.google_integrations', 'sync_lock_until', 'select'),
          'app não lê sync_lock_until');

select * from finish();
rollback;
