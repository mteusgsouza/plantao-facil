-- Fase 9: Google Agenda (V-05, A-18). RLS de google_integrations e google_event_links; o refresh token só no Vault e
-- inacessível ao app; o app não cria nem mexe em evento importado (source google); só o dono vê os importados;
-- desligar apaga importados e token; plantões do usuário para o Google; fila de sincronização; anon sem execute.
-- Roda com: npx supabase test db
-- A = Ana (gerente do G1, faz plantão), B = Beto (membro do G1), C = Clara (sem grupo nem integração).
-- Datas relativas a hoje (America/Sao_Paulo): D+n. Regras cycle 48h, 12h de plantão.
--   Ana: 07h em D-4, D-2, D, D+2, D+4, D+6...   Beto: 07h em D-3, D-1, D+1, D+3, D+5, D+7...
begin;

select plan(74);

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
create function pg_temp.day(p_days int) returns date language sql as $$
  select (date_trunc('day', now() at time zone 'America/Sao_Paulo') + make_interval(days => p_days))::date
$$;
create function pg_temp.pat(p_days int, p_time text) returns jsonb language sql as $$
  select jsonb_build_object('kind', 'cycle', 'startTime', p_time, 'anchorStart', pg_temp.at(p_days, p_time),
                            'dutyHours', 12, 'cycleHours', 48, 'label', '12x36')
$$;
create function pg_temp.sid(p_pat uuid, p_ts timestamptz) returns text language sql as $$
  select 'sh_' || p_pat::text || '_' || to_char(p_ts at time zone 'America/Sao_Paulo', 'YYYYMMDDHH24')
$$;
create function pg_temp.sa(p_days int) returns text language sql as $$
  select pg_temp.sid(current_setting('t.pa')::uuid, pg_temp.at(p_days, '07:00')) $$;
create function pg_temp.sb(p_days int) returns text language sql as $$
  select pg_temp.sid(current_setting('t.pb')::uuid, pg_temp.at(p_days, '07:00')) $$;
create function pg_temp.ana() returns text language sql as $$ select '11111111-1111-1111-1111-111111111111' $$;
create function pg_temp.beto() returns text language sql as $$ select '22222222-2222-2222-2222-222222222222' $$;
create function pg_temp.clara() returns text language sql as $$ select '33333333-3333-3333-3333-333333333333' $$;
-- Plantões do Google de uma pessoa na janela D-5 .. D+8 (por cima do RLS, executada como dono).
create function pg_temp.ids(p_user text) returns text language sql security definer as $$
  select coalesce(string_agg(s.shift_id, ',' order by s.starts_at), '')
    from public.google_sync_shifts(p_user::uuid, pg_temp.at(-5, '00:00'), pg_temp.at(8, '00:00')) s $$;
create function pg_temp.n(p_user text) returns int language sql security definer as $$
  select count(*)::int from public.google_sync_shifts(p_user::uuid, pg_temp.at(-5, '00:00'), pg_temp.at(8, '00:00')) $$;
create function pg_temp.has(p_user text, p_shift text) returns boolean language sql security definer as $$
  select exists (select 1 from public.google_sync_shifts(p_user::uuid, pg_temp.at(-5, '00:00'), pg_temp.at(8, '00:00')) s
                  where s.shift_id = p_shift) $$;
create function pg_temp.remind(p_user text, p_shift text) returns timestamptz language sql security definer as $$
  select s.remind_at from public.google_sync_shifts(p_user::uuid, pg_temp.at(-5, '00:00'), pg_temp.at(8, '00:00')) s
   where s.shift_id = p_shift $$;
create function pg_temp.nimp(p_user text) returns int language sql security definer as $$
  select count(*)::int from public.personal_events where user_id = p_user::uuid and source = 'google' $$;
create function pg_temp.secrets(p_user text) returns int language sql security definer as $$
  select count(*)::int from vault.secrets where name = 'google_refresh_token:' || p_user $$;
create function pg_temp.next_sync(p_user text) returns timestamptz language sql security definer as $$
  select next_sync_at from public.google_integrations where user_id = p_user::uuid $$;

select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid = 'public.google_integrations'::regclass),
  'RLS (forçado) ligado em google_integrations');
select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid = 'public.google_event_links'::regclass),
  'RLS (forçado) ligado em google_event_links');

set local role authenticated;

select pg_temp.act(pg_temp.ana());
select set_config('t.g1', public.create_group('Grupo Um', '07:00', '19:00', 1, 1)::text, true);
select set_config('t.code1', (select invite_code from public.groups where id = current_setting('t.g1')::uuid), true);
select public.request_pattern(current_setting('t.g1')::uuid, pg_temp.pat(-4, '07:00'));
select pg_temp.act(pg_temp.beto());
select set_config('t.jb', public.request_join(current_setting('t.code1'), pg_temp.pat(-3, '07:00'))::text, true);
select pg_temp.act(pg_temp.ana());
select public.decide_join_request(current_setting('t.jb')::uuid, true);

reset role;
select set_config('t.pa', (select id::text from public.schedule_patterns where user_id = pg_temp.ana()::uuid and active), true);
select set_config('t.pb', (select id::text from public.schedule_patterns where user_id = pg_temp.beto()::uuid and active), true);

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
select throws_ok($$ select calendar_id from public.google_integrations $$, '42501', null, 'o app não lê calendar_id');
select throws_ok($$ select * from vault.decrypted_secrets $$, '42501', null, 'o app não lê o Vault (decifrado)');
select throws_ok($$ select * from vault.secrets $$, '42501', null, 'o app não lê o Vault (cifrado)');
select throws_ok($$ insert into public.google_integrations (user_id, status) values (pg_temp.ana()::uuid, 'connected') $$,
  '42501', null, 'o app não grava a integração direto');
select throws_ok($$ update public.google_integrations set status = 'connected' $$, '42501', null, 'o app não edita direto');
select throws_ok($$ delete from public.google_integrations $$, '42501', null, 'o app não apaga direto');
select throws_ok($$ select * from public.google_event_links $$, '42501', null, 'o app não lê os vínculos do Google');
select throws_ok($$ select public.google_get_refresh_token(pg_temp.ana()::uuid) $$, '42501', null,
  'o app não executa a função que devolve o token');
select throws_ok($$ select public.google_purge(pg_temp.ana()::uuid) $$, '42501', null, 'o app não executa a limpeza interna');

select pg_temp.act(pg_temp.beto());
select is((select count(*)::int from public.google_integrations), 0, 'Beto não vê a integração da Ana');
select throws_ok($$ select public.set_google_options(true, true) $$, 'P0001', 'O Google Agenda não está conectado.',
  'quem não conectou não muda opções');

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
-- Opções e desligar
-- ---------------------------------------------------------------------------------------------
select pg_temp.act(pg_temp.ana());
select public.set_google_options(true, false);
select is(pg_temp.nimp(pg_temp.ana()), 0, 'desligar a importação apaga os eventos importados');
select is((select count(*)::int from public.personal_events), 1, 'o compromisso manual continua');
select is((select import_enabled from public.google_integrations), false, 'a opção fica salva');
select public.set_google_options(true, true);

reset role;
insert into public.personal_events (user_id, title, starts_at, ends_at, source, external_id)
values (pg_temp.ana()::uuid, 'Consulta (Google)', pg_temp.at(3, '10:00'), pg_temp.at(3, '11:00'), 'google', 'evt-1');
insert into public.google_event_links (user_id, shift_id, google_event_id, content_hash, ends_at)
values (pg_temp.ana()::uuid, pg_temp.sa(4), 'plt1', 'h', pg_temp.at(4, '19:00'));
update public.google_integrations set calendar_id = 'cal-123';
set local role authenticated;
select pg_temp.act(pg_temp.ana());
select public.disconnect_google();
reset role;
select is(pg_temp.nimp(pg_temp.ana()), 0, 'desligar apaga os eventos importados');
select is(pg_temp.secrets(pg_temp.ana()), 0, 'desligar apaga o token do Vault');
select is((select status from public.google_integrations), 'disconnected', 'a integração vira desconectada');
select is((select calendar_id from public.google_integrations), 'cal-123',
  'a agenda Plantões é lembrada (religar não duplica)');
select is((select count(*)::int from public.personal_events where user_id = pg_temp.ana()::uuid), 1,
  'o compromisso manual não é tocado');
select is((select count(*)::int from public.google_event_links), 1, 'sem apagar a agenda, os vínculos ficam');
select public.google_purge(pg_temp.ana()::uuid, true, 'O acesso foi revogado no Google.');
select is((select count(*)::int from public.google_event_links), 0, 'esquecer a agenda apaga os vínculos');
select is((select calendar_id from public.google_integrations), null, 'e o id da agenda');
select is((select last_error from public.google_integrations), 'O acesso foi revogado no Google.', 'o aviso fica para a tela');

-- ---------------------------------------------------------------------------------------------
-- Plantões do usuário para o Google: regras + trocas + extras; ausente e folga ficam de fora
-- ---------------------------------------------------------------------------------------------
select is(pg_temp.ids(pg_temp.ana()),
  pg_temp.sa(-4) || ',' || pg_temp.sa(-2) || ',' || pg_temp.sa(0) || ',' || pg_temp.sa(2) || ',' || pg_temp.sa(4) || ',' || pg_temp.sa(6),
  'Ana: os plantões gerados pela regra, na ordem');
select is(pg_temp.n(pg_temp.clara()), 0, 'quem não tem plantão não recebe nada');
select is((select group_name || '|' || tz || '|' || period || '|' || is_extra::text
    from public.google_sync_shifts(pg_temp.ana()::uuid, pg_temp.at(0, '00:00'), pg_temp.at(1, '00:00'))),
  'Grupo Um|America/Sao_Paulo|day|false', 'traz grupo, fuso e turno');
select is(pg_temp.remind(pg_temp.ana(), pg_temp.sa(4)), pg_temp.at(3, '20:00'),
  'lembrete do diurno: véspera às 20h (N-01)');

set local role authenticated;
select pg_temp.act(pg_temp.ana());
select public.set_shift_absence(pg_temp.sa(-2), 'absence', 'Atrasei');
select set_config('t.l1', public.request_leave(array[pg_temp.sa(4)], 'other', 'Consulta')::text, true);
select public.decide_leave(current_setting('t.l1')::uuid, true);
select pg_temp.act(pg_temp.beto());
select set_config('t.r1', public.request_swap(pg_temp.sb(5), pg_temp.ana()::uuid, array[pg_temp.sa(6)], 'Pode cobrir?')::text, true);
select pg_temp.act(pg_temp.ana());
select public.accept_swap(current_setting('t.r1')::uuid, pg_temp.sa(6));
select set_config('t.e1', public.create_extra(current_setting('t.g1')::uuid, pg_temp.day(3), 'night', 1,
  array[pg_temp.ana()::uuid])::text, true);
select public.respond_extra(current_setting('t.e1')::uuid, true);
reset role;

select ok(not pg_temp.has(pg_temp.ana(), pg_temp.sa(-2)), 'plantão com falta não vai ao Google');
select ok(not pg_temp.has(pg_temp.ana(), pg_temp.sa(4)), 'plantão de folga aprovada não vai ao Google');
select ok(not pg_temp.has(pg_temp.ana(), pg_temp.sa(6)), 'plantão trocado para outra pessoa sai da agenda de quem passou');
select ok(pg_temp.has(pg_temp.beto(), pg_temp.sa(6)), 'e entra na de quem recebeu');
select ok(pg_temp.has(pg_temp.ana(), pg_temp.sb(5)), 'a troca é mútua: o de Beto vai para Ana');
select is(pg_temp.n(pg_temp.ana()), 5, 'Ana: 6 gerados - falta - folga - trocado + recebido + extra aceito');
select is((select count(*)::int from public.google_sync_shifts(pg_temp.ana()::uuid, pg_temp.at(-5, '00:00'), pg_temp.at(8, '00:00'))
   where is_extra and period = 'night'), 1, 'o extra aceito entra, marcado como extra');
select is(pg_temp.remind(pg_temp.ana(), pg_temp.sa(0)), pg_temp.at(-1, '20:00'), 'lembrete segue as preferências padrão');

-- ---------------------------------------------------------------------------------------------
-- Fila de sincronização
-- ---------------------------------------------------------------------------------------------
select public.google_purge(pg_temp.ana()::uuid);
set local role authenticated;
select pg_temp.act(pg_temp.ana());
select public.save_google_connection('1//novo-refresh-token-0123456789');
reset role;
select is(pg_temp.secrets(pg_temp.ana()), 1, 'reconectar guarda de novo um único segredo');
update public.google_integrations set next_sync_at = now() + interval '1 hour';
set local role authenticated;
select pg_temp.act(pg_temp.beto());
select public.set_notification_prefs('{"dayShiftReminder":"eve_21h"}'::jsonb);
reset role;
select ok(pg_temp.next_sync(pg_temp.ana()) > now() + interval '30 minutes',
  'mudança de quem não conectou não mexe na fila da Ana');
set local role authenticated;
select pg_temp.act(pg_temp.ana());
select public.set_notification_prefs('{"dayShiftReminder":"eve_21h"}'::jsonb);
reset role;
select ok(pg_temp.next_sync(pg_temp.ana()) <= now(), 'mudar o lembrete marca a Ana para sincronizar agora');
update public.google_integrations set next_sync_at = now() + interval '1 hour';
update public.schedule_patterns set label = '12x36 b' where user_id = pg_temp.ana()::uuid and active;
select ok(pg_temp.next_sync(pg_temp.ana()) <= now(), 'mudar a escala marca para sincronizar');
update public.google_integrations set next_sync_at = now() + interval '1 hour';
update public.extra_shifts set status = 'cancelled' where id = current_setting('t.e1')::uuid;
select ok(pg_temp.next_sync(pg_temp.ana()) <= now(), 'cancelar o extra marca quem aceitou');

set local role service_role;
select is((select count(*)::int from public.google_claim_due(10)), 1, 'o cron reivindica quem está vencido');
select is((select count(*)::int from public.google_claim_due(10)), 0, 'e não reivindica de novo antes dos 15 min');
reset role;
select ok(pg_temp.next_sync(pg_temp.ana()) > now() + interval '10 minutes', 'a próxima rodada fica para daqui a 15 min');

-- ---------------------------------------------------------------------------------------------
-- Privilégios
-- ---------------------------------------------------------------------------------------------
select ok((select bool_and(not has_function_privilege('anon', p.oid, 'execute'))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('save_google_connection', 'set_google_options', 'disconnect_google',
    'google_purge', 'google_get_refresh_token', 'google_claim_due', 'google_sync_shifts', 'google_mark_dirty',
    'trg_google_dirty', 'trg_google_dirty_extra', 'trg_google_delete_secret')),
  'anon não executa nenhuma função da integração com o Google');
select ok((select bool_and(not has_function_privilege('authenticated', p.oid, 'execute'))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('google_purge', 'google_get_refresh_token', 'google_claim_due',
    'google_sync_shifts', 'google_mark_dirty', 'trg_google_dirty', 'trg_google_dirty_extra', 'trg_google_delete_secret')),
  'o app não executa as funções internas (token, fila, plantões)');
select ok((select bool_and(has_function_privilege('authenticated', p.oid, 'execute'))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('save_google_connection', 'set_google_options', 'disconnect_google')),
  'o app executa as três RPCs da integração');
select ok((select bool_and(has_function_privilege('service_role', p.oid, 'execute'))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('google_purge', 'google_get_refresh_token', 'google_claim_due',
    'google_sync_shifts')),
  'o servidor (service_role) executa as funções internas');
set local role anon;
select throws_ok($$ select * from public.google_integrations $$, '42501', null, 'anônimo não lê google_integrations');
select throws_ok($$ select * from public.google_event_links $$, '42501', null, 'anônimo não lê google_event_links');
reset role;

select * from finish();
rollback;
