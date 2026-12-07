-- Google Agenda só leitura (V-05, A-18). RLS de google_integrations; o refresh token só no Vault e inacessível ao app;
-- o app não cria nem mexe em evento importado (source google); só o dono vê os importados; desligar apaga importados e
-- token; fila de sincronização só pelo relógio; a exportação (vínculos, plantões, opções, triggers) não existe mais;
-- anon sem execute. Roda com: npx supabase test db
-- A = Ana, B = Beto, C = Clara (sem integração). Datas relativas a hoje (America/Sao_Paulo): D+n.
begin;

select plan(64);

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
create function pg_temp.at(p_days int, p_time text) returns timestamptz language sql as $$
  select (date_trunc('day', now() at time zone 'America/Sao_Paulo') + make_interval(days => p_days) + p_time::interval)
         at time zone 'America/Sao_Paulo'
$$;
create function pg_temp.ana() returns text language sql as $$ select '11111111-1111-1111-1111-111111111111' $$;
create function pg_temp.beto() returns text language sql as $$ select '22222222-2222-2222-2222-222222222222' $$;
create function pg_temp.clara() returns text language sql as $$ select '33333333-3333-3333-3333-333333333333' $$;
create function pg_temp.nimp(p_user text) returns int language sql security definer as $$
  select count(*)::int from public.personal_events where user_id = p_user::uuid and source = 'google' $$;
create function pg_temp.secrets(p_user text) returns int language sql security definer as $$
  select count(*)::int from vault.secrets where name = 'google_refresh_token:' || p_user $$;
create function pg_temp.next_sync(p_user text) returns timestamptz language sql security definer as $$
  select next_sync_at from public.google_integrations where user_id = p_user::uuid $$;

select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid = 'public.google_integrations'::regclass),
  'RLS (forçado) ligado em google_integrations');

set local role authenticated;

reset role;

-- ---------------------------------------------------------------------------------------------
-- Conectar: o token vai para o Vault; o app nunca o lê
-- ---------------------------------------------------------------------------------------------
set local role authenticated;
select pg_temp.act(pg_temp.ana());
select throws_ok($$ select public.save_google_connection('curto') $$, 'P0001', 'O Google não enviou a autorização. Tente conectar de novo.',
  'token vazio ou curto é recusado em pt-BR');
select lives_ok($$ select public.save_google_connection('1//refresh-token-da-ana-0123456789') $$, 'Ana conecta o Google');
select is((select status from public.google_integrations), 'connected', 'a integração fica conectada');
select is((select count(*)::int from public.google_integrations), 1, 'Ana vê só a própria linha');
select throws_ok($$ select vault_secret_id from public.google_integrations $$, '42501', null,
  'o app não lê a referência do segredo');
select throws_ok($$ select * from public.google_integrations $$, '42501', null, 'select * falha: há coluna interna sem grant');
select throws_ok($$ select next_sync_at from public.google_integrations $$, '42501', null, 'o app não lê next_sync_at');
select throws_ok($$ select sync_lock_until from public.google_integrations $$, '42501', null, 'o app não lê sync_lock_until');
select throws_ok($$ select * from vault.decrypted_secrets $$, '42501', null, 'o app não lê o Vault (decifrado)');
select throws_ok($$ select * from vault.secrets $$, '42501', null, 'o app não lê o Vault (cifrado)');
select throws_ok($$ insert into public.google_integrations (user_id, status) values (pg_temp.ana()::uuid, 'connected') $$,
  '42501', null, 'o app não grava a integração direto');
select throws_ok($$ update public.google_integrations set status = 'connected' $$, '42501', null, 'o app não edita direto');
select throws_ok($$ delete from public.google_integrations $$, '42501', null, 'o app não apaga direto');
select throws_ok($$ select public.google_get_refresh_token(pg_temp.ana()::uuid) $$, '42501', null,
  'o app não executa a função que devolve o token');
select throws_ok($$ select public.google_purge(pg_temp.ana()::uuid, null) $$, '42501', null, 'o app não executa a limpeza interna');

select pg_temp.act(pg_temp.beto());
select is((select count(*)::int from public.google_integrations), 0, 'Beto não vê a integração da Ana');
select throws_ok($$ select public.set_google_options(true, true) $$, '42883', null, 'não há mais opções de exportação');

reset role;
select is(pg_temp.secrets(pg_temp.ana()), 1, 'o token da Ana está no Vault');
select isnt((select secret from vault.secrets where name = 'google_refresh_token:' || pg_temp.ana()),
  '1//refresh-token-da-ana-0123456789', 'e está cifrado em repouso');
set local role service_role;
select is(public.google_get_refresh_token(pg_temp.ana()::uuid), '1//refresh-token-da-ana-0123456789',
  'o servidor (service_role) lê o token decifrado');
reset role;

-- ---------------------------------------------------------------------------------------------
-- Eventos importados: só o servidor cria; o app só lê os próprios; ninguém mais vê
-- ---------------------------------------------------------------------------------------------
insert into public.personal_events (user_id, title, starts_at, ends_at, source, external_id, external_updated_at)
values (pg_temp.ana()::uuid, 'Consulta (Google)', pg_temp.at(3, '10:00'), pg_temp.at(3, '11:00'), 'google', 'evt-1', now()),
       (pg_temp.ana()::uuid, 'Curso (Google)', pg_temp.at(4, '08:00'), pg_temp.at(4, '12:00'), 'google', 'evt-2', now());
select throws_ok($$ insert into public.personal_events (user_id, title, starts_at, ends_at, source, external_id)
  values (pg_temp.ana()::uuid, 'Repetido', pg_temp.at(3, '10:00'), pg_temp.at(3, '11:00'), 'google', 'evt-1') $$, '23505', null,
  'o mesmo evento do Google não duplica (único por usuário + id externo)');
select throws_ok($$ insert into public.personal_events (user_id, title, starts_at, ends_at, source)
  values (pg_temp.ana()::uuid, 'Sem id', pg_temp.at(3, '10:00'), pg_temp.at(3, '11:00'), 'google') $$, '23514', null,
  'source google exige id externo');
select throws_ok($$ insert into public.personal_events (user_id, title, starts_at, ends_at, external_id)
  values (pg_temp.ana()::uuid, 'Manual com id', pg_temp.at(3, '10:00'), pg_temp.at(3, '11:00'), 'x') $$, '23514', null,
  'id externo só em evento do Google');

set local role authenticated;
select pg_temp.act(pg_temp.ana());
select is((select count(*)::int from public.personal_events where source = 'google'), 2, 'Ana vê os dois importados');
select throws_ok($$ insert into public.personal_events (title, starts_at, ends_at, source)
  values ('Falso', now(), now() + interval '1 hour', 'google') $$, '42501', null, 'o app não cria evento com source google');
select throws_ok($$ insert into public.personal_events (title, starts_at, ends_at, external_id)
  values ('Falso', now(), now() + interval '1 hour', 'abc') $$, '42501', null, 'o app não define o id externo');
select throws_ok($$ update public.personal_events set source = 'google' $$, '42501', null, 'o app não troca a origem');
select lives_ok($$ insert into public.personal_events (id, title, starts_at, ends_at)
  values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Meu compromisso', now(), now() + interval '1 hour') $$,
  'o app cria compromisso manual');
update public.personal_events set title = 'Editado' where source = 'google';
select is((select count(*)::int from public.personal_events where title = 'Editado'), 0, 'o app não edita evento importado');
delete from public.personal_events where source = 'google';
select is((select count(*)::int from public.personal_events where source = 'google'), 2, 'o app não apaga evento importado');
update public.personal_events set title = 'Meu compromisso 2' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select is((select title from public.personal_events where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 'Meu compromisso 2',
  'o app continua editando o manual');
select pg_temp.act(pg_temp.beto());
select is((select count(*)::int from public.personal_events), 0, 'colega do grupo não vê os importados nem os manuais');
select pg_temp.act(pg_temp.clara());
select is((select count(*)::int from public.personal_events), 0, 'quem está fora do grupo também não');

-- ---------------------------------------------------------------------------------------------
-- Desligar
-- ---------------------------------------------------------------------------------------------
select pg_temp.act(pg_temp.ana());
select is(pg_temp.nimp(pg_temp.ana()), 2, 'ainda há dois importados antes de desligar');
select public.disconnect_google();
reset role;
select is(pg_temp.nimp(pg_temp.ana()), 0, 'desligar apaga os eventos importados');
select is(pg_temp.secrets(pg_temp.ana()), 0, 'desligar apaga o token do Vault');
select is((select status from public.google_integrations), 'disconnected', 'a integração vira desconectada');
select is((select granted_scopes from public.google_integrations), '{}'::text[], 'sem escopos concedidos');
select is((select count(*)::int from public.personal_events where user_id = pg_temp.ana()::uuid), 1,
  'o compromisso manual não é tocado');
select public.google_purge(pg_temp.ana()::uuid, 'O acesso foi revogado no Google.');
select is((select last_error from public.google_integrations), 'O acesso foi revogado no Google.', 'o aviso fica para a tela');

-- ---------------------------------------------------------------------------------------------
-- ---------------------------------------------------------------------------------------------
-- Fila de sincronização: só pelo relógio (nenhuma trigger de escala mexe nela)
-- ---------------------------------------------------------------------------------------------
select public.google_purge(pg_temp.ana()::uuid);
set local role authenticated;
select pg_temp.act(pg_temp.ana());
select public.save_google_connection('1//novo-refresh-token-0123456789');
reset role;
select is(pg_temp.secrets(pg_temp.ana()), 1, 'reconectar guarda de novo um único segredo');
update public.google_integrations set next_sync_at = now() + interval '1 hour';
select is((select count(*)::int from public.google_claim_due(10)), 0, 'ainda não venceu: o cron não reivindica') ;
update public.google_integrations set next_sync_at = now() - interval '1 minute';

set local role service_role;
select is((select count(*)::int from public.google_claim_due(10)), 1, 'o cron reivindica quem está vencido');
select is((select count(*)::int from public.google_claim_due(10)), 0, 'e não reivindica de novo antes dos 15 min');
reset role;
select ok(pg_temp.next_sync(pg_temp.ana()) > now() + interval '10 minutes', 'a próxima rodada fica para daqui a 15 min');

-- ---------------------------------------------------------------------------------------------
-- O que saiu da exportação
-- ---------------------------------------------------------------------------------------------
select hasnt_table('public', 'google_event_links', 'a tabela de vínculos plantão/evento não existe mais');
select hasnt_column('public', 'google_integrations', 'calendar_id', 'sem calendar_id');
select hasnt_column('public', 'google_integrations', 'export_enabled', 'sem export_enabled');
select hasnt_column('public', 'google_integrations', 'import_enabled', 'sem import_enabled (conectado = importando)');
select hasnt_function('public', 'google_sync_shifts', 'sem a função de plantões para o Google');
select hasnt_function('public', 'set_google_options', 'sem a RPC de opções');
select hasnt_function('public', 'google_mark_dirty', 'sem google_mark_dirty');
select hasnt_function('public', 'trg_google_dirty', 'sem trg_google_dirty');
select hasnt_function('public', 'trg_google_dirty_extra', 'sem trg_google_dirty_extra');
select is((select count(*)::int from pg_trigger where tgname like 'google\_dirty%' and not tgisinternal), 0,
  'nenhuma trigger de "sujo" nas tabelas da escala');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'google_purge'), 1, 'google_purge tem uma única assinatura');
select ok(has_function_privilege('service_role', 'public.google_purge(uuid, text)', 'execute'), 'service_role executa google_purge(uuid, text)');
select is((select string_agg(a.attname, ',' order by a.attname) from pg_attribute a
  where a.attrelid = 'public.google_integrations'::regclass and a.attnum > 0 and not a.attisdropped
    and has_column_privilege('authenticated', a.attrelid, a.attnum, 'select')),
  'granted_scopes,last_error,last_sync_at,status,updated_at,user_id', 'o app lê só as colunas não secretas');

-- ---------------------------------------------------------------------------------------------
-- Privilégios
-- ---------------------------------------------------------------------------------------------
select ok((select bool_and(not has_function_privilege('anon', p.oid, 'execute'))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('save_google_connection', 'disconnect_google',
    'google_purge', 'google_get_refresh_token', 'google_claim_due', 'trg_google_delete_secret')),
  'anon não executa nenhuma função da integração com o Google');
select ok((select bool_and(not has_function_privilege('authenticated', p.oid, 'execute'))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('google_purge', 'google_get_refresh_token', 'google_claim_due',
    'trg_google_delete_secret')),
  'o app não executa as funções internas (token, fila, plantões)');
select ok((select bool_and(has_function_privilege('authenticated', p.oid, 'execute'))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('save_google_connection', 'disconnect_google')),
  'o app executa as duas RPCs da integração');
select ok((select bool_and(has_function_privilege('service_role', p.oid, 'execute'))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('google_purge', 'google_get_refresh_token', 'google_claim_due')),
  'o servidor (service_role) executa as funções internas');
set local role anon;
select throws_ok($$ select * from public.google_integrations $$, '42501', null, 'anônimo não lê google_integrations');
reset role;

select * from finish();
rollback;
