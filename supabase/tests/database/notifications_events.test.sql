-- Fase 8: notificações. RLS de notifications, notification_prefs e push_subscriptions; cada evento gera o aviso certo
-- para a pessoa certa e nada para terceiros; V-06; send_at no silêncio e urgente; lembretes idempotentes; despacho do
-- push; anon sem execute. Roda com: npx supabase test db
-- A = Ana (gerente do G1, faz plantão), B = Beto (membro do G1 e do G2), C = Carla (membro do G1),
-- D = Davi (gerente do G2, só gestão), E = Eva (sem grupo), F = Fábio (membro do G1).
-- Datas relativas a hoje (America/Sao_Paulo): D+n = n dias depois de hoje. Regras cycle 48h, 12h de plantão.
--   Ana  G1: 07h em D-4, D-2, D, D+2, D+4, D+6...   Beto G1: 07h em D-3, D-1, D+1, D+3, D+5, D+7, D+9, D+11...
--   Carla G1: 19h em D-3, D-1, D+1, D+3, D+5...     Beto G2: 07h em D+12, D+14...   Fábio G1: só a partir de D+40.
-- Todos começam com silêncio desligado (início = fim) e sem silêncio pós-noturno, para o aviso valer já (send_at = now()).
begin;

select plan(162);

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.email,
       json_build_object('full_name', u.email)::jsonb, now(), now()
from (values
  ('11111111-1111-1111-1111-111111111111', 'ana@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'beto@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'carla@example.test'),
  ('44444444-4444-4444-4444-444444444444', 'davi@example.test'),
  ('55555555-5555-5555-5555-555555555555', 'eva@example.test'),
  ('66666666-6666-6666-6666-666666666666', 'fabio@example.test')
) as u(id, email);

insert into public.notification_prefs (user_id, quiet_start, quiet_end, post_night_silence)
select id, '00:00', '00:00', false from public.profiles;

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
create function pg_temp.sc(p_days int) returns text language sql as $$
  select pg_temp.sid(current_setting('t.pc')::uuid, pg_temp.at(p_days, '19:00')) $$;
create function pg_temp.slot(p_days int, p_period text) returns jsonb language sql as $$
  select jsonb_build_object('date', pg_temp.day(p_days)::text, 'period', p_period)
$$;
create function pg_temp.g1() returns uuid language sql as $$ select current_setting('t.g1')::uuid $$;
create function pg_temp.k(p_key text) returns uuid language sql as $$ select current_setting('t.' || p_key)::uuid $$;
create function pg_temp.ana() returns text language sql as $$ select '11111111-1111-1111-1111-111111111111' $$;
create function pg_temp.beto() returns text language sql as $$ select '22222222-2222-2222-2222-222222222222' $$;
create function pg_temp.carla() returns text language sql as $$ select '33333333-3333-3333-3333-333333333333' $$;
create function pg_temp.davi() returns text language sql as $$ select '44444444-4444-4444-4444-444444444444' $$;
create function pg_temp.eva() returns text language sql as $$ select '55555555-5555-5555-5555-555555555555' $$;
create function pg_temp.fabio() returns text language sql as $$ select '66666666-6666-6666-6666-666666666666' $$;
-- Leitura por cima do RLS (security definer), para conferir o que o servidor criou.
create function pg_temp.cnt(u text, t text default null) returns int language sql security definer as $$
  select count(*)::int from public.notifications n where n.user_id = u::uuid and (t is null or n.type = t) $$;
create function pg_temp.total() returns int language sql security definer as $$
  select count(*)::int from public.notifications $$;
create function pg_temp.clear() returns void language sql security definer as $$
  delete from public.notifications $$;
create function pg_temp.txt(u text, t text) returns text language sql security definer as $$
  select string_agg(n.title || ' | ' || n.body, ' // ' order by n.title, n.body)
    from public.notifications n where n.user_id = u::uuid and n.type = t $$;
create function pg_temp.reminders(p_user text, p_shift text) returns int language sql security definer as $$
  select count(*)::int from public.notifications n
   where n.user_id = p_user::uuid and n.dedupe_key = 'reminder:' || p_shift $$;
create function pg_temp.remind_at(p_user text, p_shift text) returns timestamptz language sql security definer as $$
  select n.send_at from public.notifications n where n.user_id = p_user::uuid and n.dedupe_key = 'reminder:' || p_shift $$;
create function pg_temp.reminder_text(p_user text, p_shift text) returns text language sql security definer as $$
  select n.title || ' | ' || n.body || ' | ' || n.link from public.notifications n
   where n.user_id = p_user::uuid and n.dedupe_key = 'reminder:' || p_shift $$;
create function pg_temp.gen(p_horizon interval) returns int language sql security definer as $$
  select public.generate_shift_reminders(p_horizon) $$;

set local role authenticated;

select pg_temp.act(pg_temp.ana());
select set_config('t.g1', public.create_group('Grupo Um', '07:00', '19:00', 1, 1)::text, true);
select set_config('t.code1', (select invite_code from public.groups where id = pg_temp.g1()), true);
select public.request_pattern(pg_temp.g1(), pg_temp.pat(-4, '07:00'));
select pg_temp.act(pg_temp.davi());
select set_config('t.g2', public.create_group('Grupo Dois', '07:00', '19:00', 1, 1, 'rose', false)::text, true);
select set_config('t.code2', (select invite_code from public.groups where id = current_setting('t.g2')::uuid), true);

select pg_temp.act(pg_temp.beto());
select set_config('t.jb1', public.request_join(current_setting('t.code1'), pg_temp.pat(-3, '07:00'))::text, true);
select set_config('t.jb2', public.request_join(current_setting('t.code2'), pg_temp.pat(12, '07:00'))::text, true);
select pg_temp.act(pg_temp.carla());
select set_config('t.jc1', public.request_join(current_setting('t.code1'), pg_temp.pat(-3, '19:00'))::text, true);
select pg_temp.act(pg_temp.fabio());
select set_config('t.jf1', public.request_join(current_setting('t.code1'), pg_temp.pat(40, '07:00'))::text, true);

-- ---------------------------------------------------------------------------------------------
-- Entrada em grupo: pedido (gerentes) e decisão (a pessoa)
-- ---------------------------------------------------------------------------------------------
select is(pg_temp.cnt(pg_temp.ana(), 'pattern_request'), 3, 'a gerente do G1 recebe os 3 pedidos de entrada');
select is(pg_temp.cnt(pg_temp.davi(), 'pattern_request'), 1, 'o gerente do G2 recebe só o pedido do G2');
select is(pg_temp.total(), 4, 'ninguém mais é avisado (nem quem pediu)');
select is(pg_temp.txt(pg_temp.davi(), 'pattern_request'), 'Pedido para entrar no grupo | beto@example.test quer entrar em Grupo Dois.',
  'texto do pedido de entrada');

select pg_temp.act(pg_temp.ana());
select public.decide_join_request(current_setting('t.jb1')::uuid, true);
select public.decide_join_request(current_setting('t.jc1')::uuid, true);
select public.decide_join_request(current_setting('t.jf1')::uuid, true);
select pg_temp.act(pg_temp.davi());
select public.decide_join_request(current_setting('t.jb2')::uuid, true);

select is(pg_temp.cnt(pg_temp.beto(), 'pattern_decision'), 2, 'Beto é avisado das duas aprovações');
select is(pg_temp.cnt(pg_temp.carla(), 'pattern_decision'), 1, 'Carla é avisada da aprovação');
select is(pg_temp.cnt(pg_temp.fabio(), 'pattern_decision'), 1, 'Fábio é avisado da aprovação');
select is(pg_temp.total(), 8, 'a decisão não avisa os gerentes nem terceiros');
select is(pg_temp.txt(pg_temp.carla(), 'pattern_decision'), 'Entrada aprovada | Você agora faz parte de Grupo Um.',
  'texto da aprovação de entrada');

reset role;
select set_config('t.pa', (select id::text from public.schedule_patterns
  where user_id = pg_temp.ana()::uuid and active), true);
select set_config('t.pb', (select id::text from public.schedule_patterns
  where user_id = pg_temp.beto()::uuid and group_id = pg_temp.g1() and active), true);
select set_config('t.pc', (select id::text from public.schedule_patterns
  where user_id = pg_temp.carla()::uuid and active), true);
select pg_temp.clear();
set local role authenticated;

-- Recusa de entrada com motivo
select pg_temp.act(pg_temp.eva());
select set_config('t.je', public.request_join(current_setting('t.code1'), pg_temp.pat(3, '07:00'))::text, true);
select pg_temp.act(pg_temp.ana());
select public.decide_join_request(current_setting('t.je')::uuid, false, 'Sem vaga');
select is(pg_temp.txt(pg_temp.eva(), 'pattern_decision'), 'Entrada recusada | O gerente de Grupo Um recusou seu pedido. Motivo: Sem vaga',
  'recusa de entrada com o motivo');
select is(pg_temp.total(), 2, 'pedido (Ana) e recusa (Eva): só isso');
select pg_temp.clear();

-- ---------------------------------------------------------------------------------------------
-- Mudança de escala: pedido (gerentes) e decisão (a pessoa); cancelar não avisa
-- ---------------------------------------------------------------------------------------------
select pg_temp.act(pg_temp.carla());
select public.request_pattern(pg_temp.g1(), pg_temp.pat(-3, '19:00'));
select is(pg_temp.txt(pg_temp.ana(), 'pattern_request'),
  'Pedido de mudança de escala | carla@example.test pediu mudar a escala em Grupo Um.', 'pedido de mudança de escala');
select is(pg_temp.total(), 1, 'só a gerente é avisada do pedido de mudança');
select set_config('t.pr1', (select id::text from public.pattern_requests where user_id = pg_temp.carla()::uuid and status = 'pending'), true);
select pg_temp.act(pg_temp.ana());
select public.decide_pattern_request(current_setting('t.pr1')::uuid, false, 'Muito em cima da hora');
select is(pg_temp.txt(pg_temp.carla(), 'pattern_decision'),
  'Mudança de escala recusada | O gerente de Grupo Um recusou sua mudança de escala. Motivo: Muito em cima da hora',
  'recusa da mudança de escala com o motivo');
select is(pg_temp.total(), 2, 'a decisão só avisa a Carla');
select pg_temp.act(pg_temp.carla());
select public.request_pattern(pg_temp.g1(), pg_temp.pat(-3, '19:00'));
select set_config('t.pr2', (select id::text from public.pattern_requests where user_id = pg_temp.carla()::uuid and status = 'pending'), true);
select public.cancel_pattern_request(current_setting('t.pr2')::uuid);
select is(pg_temp.total(), 3, 'novo pedido avisa a gerente; cancelar não avisa ninguém');
select pg_temp.clear();

-- ---------------------------------------------------------------------------------------------
-- Trocas: pedido (alvo), recusa/aceite/expiração (solicitante), desfazer e devolução (alvo)
-- ---------------------------------------------------------------------------------------------
select pg_temp.act(pg_temp.ana());
select set_config('t.r0', public.request_swap(pg_temp.sa(6), pg_temp.beto()::uuid, array[pg_temp.sb(7)], 'Pode cobrir?')::text, true);
select is(pg_temp.txt(pg_temp.beto(), 'swap_request'),
  'Pedido de troca | ana@example.test pediu para trocar plantão com você.', 'pedido de troca vai ao alvo');
select is(pg_temp.total(), 1, 'ninguém mais é avisado do pedido de troca (nem o gerente, nem quem pediu)');
select pg_temp.act(pg_temp.beto());
select public.reject_swap(current_setting('t.r0')::uuid);
select is(pg_temp.txt(pg_temp.ana(), 'swap_response'),
  'Pedido recusado | beto@example.test recusou seu pedido de troca.', 'recusa vai a quem pediu');
select is(pg_temp.total(), 2, 'recusar não avisa terceiros');
select pg_temp.clear();

select pg_temp.act(pg_temp.ana());
select set_config('t.r1', public.request_swap(pg_temp.sa(6), pg_temp.beto()::uuid, array[pg_temp.sb(7)], 'Pode cobrir?')::text, true);
select pg_temp.act(pg_temp.beto());
select public.accept_swap(current_setting('t.r1')::uuid, pg_temp.sb(7));
select is(pg_temp.txt(pg_temp.ana(), 'swap_response'),
  'Pedido aceito | beto@example.test aceitou seu pedido de troca.', 'aceite vai a quem pediu');
select is(pg_temp.total(), 2, 'pedido (Beto) + aceite (Ana): nada mais');
select pg_temp.clear();

select pg_temp.act(pg_temp.ana());
select set_config('t.ru', public.request_undo(current_setting('t.r1')::uuid, 'Foi engano')::text, true);
select is(pg_temp.txt(pg_temp.beto(), 'swap_request'),
  'Pedido para desfazer troca | ana@example.test pediu para desfazer a troca de plantão.', 'pedido de desfazer vai ao outro lado da troca');
select is(pg_temp.total(), 1, 'só o outro lado da troca é avisado');
select public.cancel_swap(current_setting('t.ru')::uuid);
select is(pg_temp.total(), 1, 'cancelar o pedido não avisa ninguém');
select pg_temp.clear();
select set_config('t.rr', public.request_return(pg_temp.sa(6), '{}', 'Devolve?')::text, true);
select is(pg_temp.txt(pg_temp.beto(), 'swap_request'),
  'Pedido de devolução de plantão | ana@example.test pediu um plantão de volta.', 'pedido de devolução vai a quem está com o plantão');
select is(pg_temp.total(), 1, 'e ninguém mais');
select public.cancel_swap(current_setting('t.rr')::uuid);
select pg_temp.clear();

-- Aceite que invalida o pedido concorrente: quem pediu o outro é avisado de que expirou.
select pg_temp.act(pg_temp.carla());
select set_config('t.rc', public.request_swap(pg_temp.sc(9), pg_temp.beto()::uuid, array[pg_temp.sb(11)], 'Troca comigo?')::text, true);
select pg_temp.act(pg_temp.ana());
select set_config('t.rx', public.request_swap(pg_temp.sa(10), pg_temp.beto()::uuid, array[pg_temp.sb(11)], 'E comigo?')::text, true);
select is(pg_temp.cnt(pg_temp.beto(), 'swap_request'), 2, 'Beto recebe os dois pedidos');
select pg_temp.act(pg_temp.beto());
select public.accept_swap(current_setting('t.rc')::uuid, pg_temp.sb(11));
select is((select status from public.swap_requests where id = current_setting('t.rx')::uuid), 'expired', 'o outro pedido expirou');
select is(pg_temp.txt(pg_temp.ana(), 'swap_response'),
  'Pedido expirado | Seu pedido de troca expirou: o plantão mudou ou já começou.', 'quem pediu o pedido que expirou é avisado');
select is(pg_temp.txt(pg_temp.carla(), 'swap_response'),
  'Pedido aceito | beto@example.test aceitou seu pedido de troca.', 'quem teve o pedido aceito é avisado');
select is(pg_temp.total(), 4, 'dois pedidos + aceite + expiração: nada mais');
select pg_temp.clear();

-- ---------------------------------------------------------------------------------------------
-- Folgas: pedido (gerentes), decisão (a pessoa); o gerente que decide o próprio pedido não é avisado
-- ---------------------------------------------------------------------------------------------
select pg_temp.act(pg_temp.beto());
select set_config('t.l1', public.request_leave(array[pg_temp.sb(5)], 'other', 'Consulta')::text, true);
select is(pg_temp.txt(pg_temp.ana(), 'leave_request'), 'Novo pedido de folga | beto@example.test pediu folga em 1 plantão.',
  'pedido de folga vai ao gerente');
select is(pg_temp.total(), 1, 'só o gerente do grupo é avisado (o gerente do G2 não)');
select pg_temp.act(pg_temp.ana());
select public.decide_leave(current_setting('t.l1')::uuid, true);
select is(pg_temp.txt(pg_temp.beto(), 'leave_decision'), 'Folga aprovada | O gerente aprovou seu pedido de folga.', 'folga aprovada');
select is(pg_temp.total(), 2, 'a decisão só avisa a pessoa');
select pg_temp.act(pg_temp.beto());
select set_config('t.l2', public.request_leave(array[pg_temp.sb(3)], 'other', null)::text, true);
select pg_temp.act(pg_temp.ana());
select public.decide_leave(current_setting('t.l2')::uuid, false, 'Sem cobertura');
select is(pg_temp.txt(pg_temp.beto(), 'leave_decision'),
  'Folga aprovada | O gerente aprovou seu pedido de folga. // Folga recusada | O gerente recusou seu pedido de folga. Motivo: Sem cobertura',
  'folga recusada com o motivo');
select pg_temp.clear();
select set_config('t.l3', public.request_leave(array[pg_temp.sa(14)], 'other', null)::text, true);
select public.decide_leave(current_setting('t.l3')::uuid, true);
select is(pg_temp.total(), 0, 'a gerente que pede e decide a própria folga não avisa ninguém (nem a si)');

-- ---------------------------------------------------------------------------------------------
-- Falta e atestado (V-06): o aviso nunca diz o tipo
-- ---------------------------------------------------------------------------------------------
select pg_temp.act(pg_temp.beto());
select public.set_shift_absence(pg_temp.sb(-3), 'absence', 'Atrasei');
select public.set_shift_absence(pg_temp.sb(1), 'medical_leave', 'Consulta marcada');
select is(pg_temp.cnt(pg_temp.ana(), 'absence'), 2, 'a pessoa registra: o gerente é avisado de cada registro');
select is(pg_temp.total(), 2, 'e só ele (nem a própria pessoa, nem colegas, nem o gerente do G2)');
select ok(pg_temp.txt(pg_temp.ana(), 'absence') like '%Ausência registrada | beto@example.test registrou uma ausência no plantão de %',
  'texto do gerente: "ausência", sem o tipo');
select ok(pg_temp.txt(pg_temp.ana(), 'absence') !~* '(atestado|falta|médic|consulta|atrasei)',
  'V-06: nem o tipo nem a observação aparecem no aviso ao gerente');
select pg_temp.clear();
select pg_temp.act(pg_temp.ana());
select public.set_shift_absence(pg_temp.sc(-3), 'medical_leave', 'Sigilo');
select is(pg_temp.cnt(pg_temp.carla(), 'absence'), 1, 'o gerente registra: a pessoa é avisada');
select is(pg_temp.total(), 1, 'e só ela (o gerente que fez não se avisa)');
select ok(pg_temp.txt(pg_temp.carla(), 'absence') like 'Ausência registrada | O gerente registrou uma ausência no seu plantão de %',
  'texto da pessoa');
select ok(pg_temp.txt(pg_temp.carla(), 'absence') !~* '(atestado|falta|médic|sigilo)', 'V-06: sem tipo nem observação no aviso à pessoa');
select pg_temp.clear();
select pg_temp.act(pg_temp.beto());
select public.set_shift_absence(pg_temp.sb(-1), 'medical_leave', null);
select pg_temp.clear();
select public.set_shift_absence(pg_temp.sb(-1), 'absence', null);
select is(pg_temp.txt(pg_temp.ana(), 'absence') like 'Registro de ausência atualizado | %', true,
  'mudar o tipo avisa o gerente (sem dizer o tipo)');
select is(pg_temp.total(), 1, 'só um aviso na correção');
select public.clear_shift_absence(pg_temp.sb(-3));
select is(pg_temp.total(), 1, 'desfazer o registro não avisa ninguém');
select pg_temp.clear();

-- ---------------------------------------------------------------------------------------------
-- Extra: convites, preenchido, cancelado, oferta e decisão
-- ---------------------------------------------------------------------------------------------
select pg_temp.act(pg_temp.ana());
select set_config('t.e1', public.create_extra(pg_temp.g1(), pg_temp.day(6), 'night', 2,
  array[pg_temp.beto()::uuid, pg_temp.carla()::uuid, pg_temp.fabio()::uuid])::text, true);
select is(pg_temp.cnt(pg_temp.beto(), 'extra_invite'), 1, 'convite de extra: Beto');
select is(pg_temp.cnt(pg_temp.carla(), 'extra_invite'), 1, 'convite de extra: Carla');
select is(pg_temp.cnt(pg_temp.fabio(), 'extra_invite'), 1, 'convite de extra: Fábio');
select is(pg_temp.total(), 3, 'só os convidados recebem (nem o gerente, nem Davi, nem Eva)');
select ok(pg_temp.txt(pg_temp.beto(), 'extra_invite') like 'Convite de plantão extra | Grupo Um · noturno % · 19h–07h. Responda no app.',
  'texto do convite');
select pg_temp.act(pg_temp.beto());
select public.respond_extra(pg_temp.k('e1'), true);
select is(pg_temp.total(), 3, 'aceitar com vaga sobrando não avisa ninguém');
select pg_temp.act(pg_temp.carla());
select public.respond_extra(pg_temp.k('e1'), true);
select is(pg_temp.cnt(pg_temp.ana(), 'extra_response'), 1, 'extra preenchido: o gerente é avisado');
select ok(pg_temp.txt(pg_temp.ana(), 'extra_response') like 'Plantão extra preenchido | Grupo Um · noturno % · 19h–07h: todas as vagas foram preenchidas.',
  'texto do extra preenchido');
select is(pg_temp.cnt(pg_temp.beto(), 'extra_response'), 1, 'extra preenchido: quem já tinha aceitado é avisado');
select is(pg_temp.cnt(pg_temp.carla(), 'extra_response'), 0, 'quem acabou de aceitar não é avisado de si mesmo');
select is(pg_temp.cnt(pg_temp.fabio(), 'extra_response'), 0, 'quem não respondeu não recebe o "preenchido"');
select is(pg_temp.total(), 5, 'convites (3) + preenchido (gerente e Beto): nada mais');
select pg_temp.clear();

-- Cancelar extra aberto: quem aceitou e quem não respondeu são avisados; o gerente que cancelou não
select pg_temp.act(pg_temp.ana());
select set_config('t.e2', public.create_extra(pg_temp.g1(), pg_temp.day(8), 'night', 2,
  array[pg_temp.beto()::uuid, pg_temp.fabio()::uuid])::text, true);
select pg_temp.act(pg_temp.beto());
select public.respond_extra(pg_temp.k('e2'), true);
select pg_temp.clear();
select pg_temp.act(pg_temp.ana());
select public.cancel_extra(pg_temp.k('e2'));
select ok(pg_temp.txt(pg_temp.beto(), 'extra_response') like 'Plantão extra cancelado | Grupo Um · o extra noturno % · 19h–07h foi cancelado.',
  'cancelado: quem aceitou');
select is(pg_temp.cnt(pg_temp.fabio(), 'extra_response'), 1, 'cancelado: quem não respondeu');
select is(pg_temp.total(), 2, 'e ninguém mais (nem o gerente que cancelou)');
select pg_temp.clear();

-- Oferta de extra: gerente recebe, a pessoa recebe a decisão
select pg_temp.act(pg_temp.fabio());
select set_config('t.o1', public.create_extra_offer(pg_temp.g1(),
  jsonb_build_array(pg_temp.slot(15, 'day'), pg_temp.slot(16, 'day')))::text, true);
select is(pg_temp.txt(pg_temp.ana(), 'extra_offer'), 'Oferta de extra | fabio@example.test se ofereceu para 2 turnos extras.',
  'oferta de extra vai ao gerente');
select is(pg_temp.total(), 1, 'só o gerente é avisado da oferta');
select pg_temp.act(pg_temp.ana());
select public.decide_extra_offer(pg_temp.k('o1'), jsonb_build_array(pg_temp.slot(15, 'day')), 'Ok');
select ok(pg_temp.txt(pg_temp.fabio(), 'extra_offer_decision') like 'Oferta de extra aprovada em parte | O gerente aprovou sua oferta de extra. Veja os turnos no calendário. Obs.: Ok',
  'oferta aprovada em parte');
select is(pg_temp.total(), 2, 'aprovar cria o extra já aceito: sem convite nem "preenchido" para ninguém');
select pg_temp.act(pg_temp.fabio());
select set_config('t.o2', public.create_extra_offer(pg_temp.g1(), jsonb_build_array(pg_temp.slot(18, 'day')))::text, true);
select pg_temp.act(pg_temp.ana());
select public.decide_extra_offer(pg_temp.k('o2'), '[]'::jsonb, null);
select is(pg_temp.txt(pg_temp.fabio(), 'extra_offer_decision') like '%Oferta de extra recusada | O gerente recusou sua oferta de extra.%', true,
  'oferta recusada');
select pg_temp.clear();

-- ---------------------------------------------------------------------------------------------
-- RLS de notifications, notification_prefs e push_subscriptions; funções sem execute para anon
-- ---------------------------------------------------------------------------------------------
reset role;
insert into public.notifications (user_id, type, title, body, send_at) values
  (pg_temp.eva()::uuid, 'swap_request', 'Visível', 'x', now()),
  (pg_temp.eva()::uuid, 'swap_request', 'Futura', 'x', now() + interval '1 hour'),
  (pg_temp.beto()::uuid, 'swap_request', 'Do Beto', 'x', now());
create function pg_temp.readcnt(u text) returns int language sql security definer as $$
  select count(*)::int from public.notifications n where n.user_id = u::uuid and n.read_at is not null $$;
set local role authenticated;

select pg_temp.act(pg_temp.eva());
select is((select count(*)::int from public.notifications), 1, 'cada pessoa lê só as suas e só as já vencidas');
select is((select title from public.notifications), 'Visível', 'a futura fica escondida');
select pg_temp.act(pg_temp.beto());
select is((select string_agg(title, ',') from public.notifications), 'Do Beto', 'Beto não vê as da Eva');
select pg_temp.act(pg_temp.davi());
select is((select count(*)::int from public.notifications), 0, 'gerente não vê notificação de outra pessoa');
select throws_ok($$ insert into public.notifications (user_id, type, title) values (pg_temp.davi()::uuid, 'swap_request', 'x') $$,
  '42501', null, 'o app não cria notificação');
select throws_ok($$ update public.notifications set title = 'x' $$, '42501', null, 'o app não edita notificação');
select throws_ok($$ delete from public.notifications $$, '42501', null, 'o app não apaga notificação');
select throws_ok($$ select dedupe_key from public.notifications $$, '42501', null, 'colunas internas não são lidas pelo app');
select throws_ok($$ select sent_at from public.notifications $$, '42501', null, 'sent_at não é lido pelo app');

select pg_temp.act(pg_temp.beto());
select public.mark_notification_read((select id from public.notifications limit 1) );
select is(pg_temp.readcnt(pg_temp.beto()), 1, 'marcar como lida');
select pg_temp.act(pg_temp.carla());
select lives_ok($$ select public.mark_notification_read('00000000-0000-0000-0000-000000000000') $$, 'id inexistente é ignorado');
select pg_temp.act(pg_temp.eva());
select public.mark_all_notifications_read();
select is(pg_temp.readcnt(pg_temp.eva()), 1, 'marcar todas lê só as vencidas da própria pessoa (a futura continua não lida)');
select is(pg_temp.readcnt(pg_temp.carla()), 0, 'e não mexe nas de outra pessoa');
select pg_temp.act(pg_temp.carla());
select public.mark_notification_read(n.id) from (select id from public.notifications limit 1) n;
select is(pg_temp.cnt(pg_temp.eva()), 2, 'a Carla não alcança a notificação da Eva');
set local role anon;
select throws_ok($$ select count(*) from public.notifications $$, '42501', null, 'anon não lê notificações');
select throws_ok($$ select public.mark_all_notifications_read() $$, '42501', null, 'anon não executa as RPCs de leitura');
set local role authenticated;

select ok((select bool_and(not has_function_privilege('anon', p.oid, 'execute'))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and (p.proname like 'notif%' or p.proname like 'trg_notify%'
     or p.proname in ('mark_notification_read', 'mark_all_notifications_read', 'set_notification_prefs',
        'save_push_subscription', 'delete_push_subscription', 'reminder_candidates', 'generate_shift_reminders',
        'claim_due_notifications'))),
  'anon não executa nenhuma função de notificação');
select ok((select bool_and(not has_function_privilege('authenticated', p.oid, 'execute'))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('notify_user', 'notify_managers', 'notif_user_shifts',
     'reminder_candidates', 'generate_shift_reminders', 'claim_due_notifications', 'notif_user_name',
     'notif_group_name', 'notif_extra_label', 'trg_notify_swap', 'trg_notify_leave', 'trg_notify_absence',
     'trg_notify_extra_invite', 'trg_notify_extra_status', 'trg_notify_extra_offer', 'trg_notify_pattern_request')),
  'o app não executa as funções internas (criar aviso, lembretes, despacho)');
select ok((select bool_and(has_function_privilege('authenticated', p.oid, 'execute'))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('mark_notification_read', 'mark_all_notifications_read',
     'set_notification_prefs', 'save_push_subscription', 'delete_push_subscription')),
  'o app executa as RPCs de leitura, preferências e inscrição');
select throws_ok($$ select public.notify_user(pg_temp.beto()::uuid, null, 'swap_request', 'x', 'y', '/x') $$, '42501', null,
  'o app não cria aviso para ninguém');
select throws_ok($$ select * from public.claim_due_notifications(5) $$, '42501', null, 'o app não despacha');
select throws_ok($$ select public.generate_shift_reminders() $$, '42501', null, 'o app não gera lembretes');

-- Preferências
select pg_temp.act(pg_temp.beto());
select is((select count(*)::int from public.notification_prefs), 1, 'cada pessoa lê só as próprias preferências');
select pg_temp.act(pg_temp.carla());
select is((select count(*)::int from public.notification_prefs where user_id = pg_temp.beto()::uuid), 0, 'e não as de outra pessoa');
select throws_ok($$ update public.notification_prefs set allow_urgent = false $$, '42501', null, 'o app não edita a tabela direto');
select throws_ok($$ insert into public.notification_prefs (user_id) values (pg_temp.carla()::uuid) $$, '42501', null,
  'nem insere direto');
select pg_temp.act(pg_temp.beto());
select public.set_notification_prefs('{"quietStart":"23:00","allowUrgent":false}'::jsonb);
select is((select quiet_start || '|' || quiet_end || '|' || allow_urgent || '|' || post_night_silence
  from public.notification_prefs), '23:00:00|00:00:00|false|false', 'só as chaves enviadas mudam');
select public.set_notification_prefs('{"dayShiftReminder":"eve_21h","nightShiftReminder":"off","postNightSilence":true}'::jsonb);
select is((select day_shift_reminder || '|' || night_shift_reminder || '|' || post_night_silence
  from public.notification_prefs), 'eve_21h|off|true', 'lembretes e pós-noturno');
select throws_ok($$ select public.set_notification_prefs('{"quietStart":"25:00"}'::jsonb) $$, 'P0001',
  'Horário inválido. Use o formato 00:00.', 'horário inválido');
select throws_ok($$ select public.set_notification_prefs('{"dayShiftReminder":"x"}'::jsonb) $$, 'P0001',
  'Lembrete do plantão diurno inválido.', 'lembrete diurno inválido');
select throws_ok($$ select public.set_notification_prefs('{"nightShiftReminder":"eve_20h"}'::jsonb) $$, 'P0001',
  'Lembrete do plantão noturno inválido.', 'lembrete noturno inválido');
select throws_ok($$ select public.set_notification_prefs('{"allowUrgent":"sim"}'::jsonb) $$, 'P0001',
  'Preferências inválidas.', 'booleano inválido');
select throws_ok($$ select public.set_notification_prefs(null) $$, 'P0001', 'Preferências inválidas.', 'nulo');
reset role;
delete from public.notification_prefs where user_id = pg_temp.eva()::uuid;
set local role authenticated;
select pg_temp.act(pg_temp.eva());
select public.set_notification_prefs('{"nightShiftReminder":"same_day_17h"}'::jsonb);
select is((select quiet_start || '|' || quiet_end || '|' || day_shift_reminder || '|' || night_shift_reminder || '|'
  || allow_urgent || '|' || post_night_silence from public.notification_prefs),
  '22:00:00|07:00:00|eve_20h|same_day_17h|true|true', 'sem linha: nasce com o padrão do app mais o que foi enviado');

-- Inscrições de push
select pg_temp.act(pg_temp.beto());
select public.save_push_subscription('https://push.example.test/beto-1', 'p256dh-key-beto-1', 'auth-key-beto', 'Teste');
select is((select count(*)::int from public.push_subscriptions), 1, 'a pessoa vê a própria inscrição');
select throws_ok($$ select p256dh from public.push_subscriptions $$, '42501', null, 'as chaves da inscrição não voltam ao app');
select throws_ok($$ select auth from public.push_subscriptions $$, '42501', null, 'nem o segredo de autenticação');
select throws_ok($$ insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values (pg_temp.beto()::uuid, 'https://x.example.test/yyyy', 'p256dh-key-xxxx', 'auth-key-xxxx') $$, '42501', null,
  'o app não insere direto');
select pg_temp.act(pg_temp.carla());
select is((select count(*)::int from public.push_subscriptions), 0, 'outra pessoa não vê a inscrição');
select public.delete_push_subscription('https://push.example.test/beto-1');
select pg_temp.act(pg_temp.beto());
select is((select count(*)::int from public.push_subscriptions), 1, 'outra pessoa não apaga a inscrição');
select throws_ok($$ select public.save_push_subscription('http://push.example.test/x', 'p256dh-key-xxxx', 'auth-key-xxxx') $$,
  'P0001', 'Inscrição de notificação inválida.', 'só https');
select throws_ok($$ select public.save_push_subscription('https://push.example.test/x', 'curta', 'auth-key-xxxx') $$,
  'P0001', 'Inscrição de notificação inválida.', 'chave inválida');
select pg_temp.act(pg_temp.carla());
select public.save_push_subscription('https://push.example.test/beto-1', 'p256dh-key-carla', 'auth-key-carla', 'Outro login');
select is((select count(*)::int from public.push_subscriptions), 1, 'o navegador usado por outra conta passa a ser dela');
select pg_temp.act(pg_temp.beto());
select is((select count(*)::int from public.push_subscriptions), 0, '...e sai da conta anterior');
select public.save_push_subscription('https://push.example.test/beto-1', 'p256dh-key-beto-1', 'auth-key-beto');
select public.save_push_subscription('https://push.example.test/beto-1', 'p256dh-key-beto-2', 'auth-key-beto');
select is((select count(*)::int from public.push_subscriptions), 1, 'reinscrever o mesmo navegador não duplica');
select public.save_push_subscription('https://push.example.test/beto-' || i, 'p256dh-key-' || i, 'auth-key-' || i)
  from generate_series(2, 10) i;
select throws_ok($$ select public.save_push_subscription('https://push.example.test/beto-11', 'p256dh-key-11', 'auth-key-11') $$,
  'P0001', 'Você já tem aparelhos demais com avisos ligados. Desligue algum antes.', 'no máximo 10 aparelhos');
select lives_ok($$ select public.save_push_subscription('https://push.example.test/beto-3', 'p256dh-key-3b', 'auth-key-3b') $$,
  'reinscrever aparelho existente com o limite cheio é permitido');
select public.delete_push_subscription('https://push.example.test/beto-10');
select is((select count(*)::int from public.push_subscriptions), 9, 'a pessoa desliga um aparelho');

-- ---------------------------------------------------------------------------------------------
-- send_at integrado: silêncio ao redor de agora, urgente, duplicata
-- ---------------------------------------------------------------------------------------------
reset role;
create function pg_temp.nsend(k text) returns timestamptz language sql security definer as $$
  select send_at from public.notifications where dedupe_key = k $$;
create function pg_temp.nurgent(k text) returns boolean language sql security definer as $$
  select urgent from public.notifications where dedupe_key = k $$;
update public.notification_prefs
   set quiet_start = (date_trunc('minute', now() - interval '1 hour') at time zone 'America/Sao_Paulo')::time,
       quiet_end = (date_trunc('minute', now() + interval '1 hour') at time zone 'America/Sao_Paulo')::time,
       allow_urgent = true, post_night_silence = false
 where user_id = pg_temp.beto()::uuid;
select public.notify_user(pg_temp.beto()::uuid, pg_temp.g1(), 'swap_request', 'T', 'B', '/pedidos', null, 's1');
select is(pg_temp.nsend('s1'), date_trunc('minute', now() + interval '1 hour'), 'no silêncio: adiado para o fim da janela');
select is(pg_temp.nurgent('s1'), false, 'sem plantão envolvido não é urgente');
select public.notify_user(pg_temp.beto()::uuid, pg_temp.g1(), 'swap_request', 'T', 'B', '/pedidos', now() + interval '2 hours', 's2');
select is(pg_temp.nsend('s2'), now(), 'plantão em menos de 12h e urgentes permitidos: imediato');
select is(pg_temp.nurgent('s2'), true, 'marcado como urgente');
select public.notify_user(pg_temp.beto()::uuid, pg_temp.g1(), 'swap_request', 'T', 'B', '/pedidos', now() + interval '13 hours', 's3');
select is(pg_temp.nsend('s3'), date_trunc('minute', now() + interval '1 hour'), 'plantão em mais de 12h não é urgente: respeita o silêncio');
update public.notification_prefs set allow_urgent = false where user_id = pg_temp.beto()::uuid;
select public.notify_user(pg_temp.beto()::uuid, pg_temp.g1(), 'swap_request', 'T', 'B', '/pedidos', now() + interval '2 hours', 's4');
select is(pg_temp.nsend('s4'), date_trunc('minute', now() + interval '1 hour'), 'urgentes desligados: respeita o silêncio');
select public.notify_user(pg_temp.beto()::uuid, pg_temp.g1(), 'swap_request', 'T', 'B', '/pedidos', null, 's1');
select is((select count(*)::int from public.notifications where dedupe_key = 's1'), 1, 'mesma dedupe_key não duplica');
select public.notify_user(pg_temp.carla()::uuid, pg_temp.g1(), 'swap_request', 'T', 'B', '/pedidos', null, 's5');
select is(pg_temp.nsend('s5'), now(), 'sem janela (início = fim): imediato');
select pg_temp.clear();

-- ---------------------------------------------------------------------------------------------
-- Lembretes de plantão (N-01, N-02)
-- ---------------------------------------------------------------------------------------------
delete from public.notification_prefs;
select ok(pg_temp.gen(interval '20 days') > 0, 'o job gera os lembretes');
select is(pg_temp.remind_at(pg_temp.ana(), pg_temp.sa(8)), pg_temp.at(7, '20:00'), 'diurno: véspera às 20h');
select is(pg_temp.reminder_text(pg_temp.ana(), pg_temp.sa(8)) ~ '^Plantão diurno · (seg|ter|qua|qui|sex|sáb|dom), [0-9]{2}/[0-9]{2} \| 07h–19h · Grupo Um \| /plantao/sh_', true,
  'texto do lembrete');
select is(pg_temp.remind_at(pg_temp.ana(), pg_temp.sb(7)), pg_temp.at(6, '20:00'), 'plantão trocado: o lembrete vai para quem está com ele');
select is(pg_temp.reminders(pg_temp.beto(), pg_temp.sb(7)), 0, '...e não para quem passou adiante');
select is(pg_temp.remind_at(pg_temp.beto(), pg_temp.sa(6)), pg_temp.at(5, '20:00'), 'o plantão que Beto recebeu na troca');
select is(pg_temp.remind_at(pg_temp.beto(), pg_temp.sc(9)), pg_temp.at(9, '15:00'), 'noturno: mesmo dia às 15h');
select ok(pg_temp.reminder_text(pg_temp.beto(), pg_temp.sc(9)) like 'Plantão noturno · %| 19h–07h · Grupo Um | /plantao/%', 'texto do noturno');
select is(pg_temp.reminders(pg_temp.carla(), pg_temp.sc(9)), 0, 'Carla passou o noturno adiante');
select is(pg_temp.remind_at(pg_temp.carla(), pg_temp.sb(11)), pg_temp.at(10, '20:00'), 'e recebeu o diurno de Beto');
select is(pg_temp.reminders(pg_temp.ana(), pg_temp.sa(14)), 0, 'folga aprovada: sem lembrete');
select is(pg_temp.reminders(pg_temp.beto(), pg_temp.sb(5)), 0, 'folga aprovada de Beto: sem lembrete');
select is(pg_temp.reminders(pg_temp.beto(), pg_temp.sb(1)), 0, 'plantão ausente: sem lembrete');
select is((select count(*)::int from public.notifications n
  where n.dedupe_key = 'reminder:rx_' || pg_temp.k('e1')::text || '_' || pg_temp.beto()), 1, 'extra aceito: lembrete para Beto');
select is((select n.send_at from public.notifications n
  where n.dedupe_key = 'reminder:rx_' || pg_temp.k('e1')::text || '_' || pg_temp.carla()), pg_temp.at(6, '15:00'),
  'extra noturno: mesmo dia às 15h');
select ok((select n.title from public.notifications n
  where n.dedupe_key = 'reminder:rx_' || pg_temp.k('e1')::text || '_' || pg_temp.beto()) like 'Plantão extra noturno · %',
  'título do extra');
select is((select count(*)::int from public.notifications n where n.dedupe_key like 'reminder:rx_' || pg_temp.k('e2')::text || '%'), 0,
  'extra cancelado: sem lembrete');
select is((select count(*)::int from public.notifications n
  where n.user_id = pg_temp.fabio()::uuid and n.type = 'shift_reminder'), 1, 'Fábio: só o extra que a oferta aprovada criou');
select is((select count(*)::int from public.notifications where type = 'shift_reminder' and event_at <= now()), 0,
  'nada de lembrete para plantão que já começou');
select is(pg_temp.reminders(pg_temp.eva(), pg_temp.sa(8)), 0, 'quem não tem o plantão não recebe');
select is((select count(*)::int from public.notifications where type <> 'shift_reminder'), 0, 'o job só cria lembretes');
select is(pg_temp.gen(interval '20 days'), 0, 'rodar de novo não cria nem muda nada');
select is((select count(*)::int from public.notifications where dedupe_key = 'reminder:' || pg_temp.sa(8)), 1, 'sem duplicata');

-- Escala mudou depois do lembrete: obsoleto sai
select is(pg_temp.reminders(pg_temp.ana(), pg_temp.sa(12)), 1, 'lembrete do plantão de Ana (D+12) existe');
set local role authenticated;
select pg_temp.act(pg_temp.ana());
select public.set_shift_absence(pg_temp.sa(12), 'medical_leave', null);
reset role;
select pg_temp.gen(interval '20 days');
select is(pg_temp.reminders(pg_temp.ana(), pg_temp.sa(12)), 0, 'plantão que virou ausência perde o lembrete');
set local role authenticated;
select pg_temp.act(pg_temp.carla());
select set_config('t.rs', public.request_swap(pg_temp.sb(11), pg_temp.fabio()::uuid, '{}', 'Cobre pra mim?')::text, true);
select pg_temp.act(pg_temp.fabio());
select public.accept_swap(pg_temp.k('rs'), null);
reset role;
select pg_temp.gen(interval '20 days');
select is(pg_temp.reminders(pg_temp.carla(), pg_temp.sb(11)), 0, 'plantão trocado de novo: o lembrete antigo sai');
select is(pg_temp.remind_at(pg_temp.fabio(), pg_temp.sb(11)), pg_temp.at(10, '20:00'), '...e nasce para quem recebeu');

-- Preferência mudou: reagenda; desligado: remove; já despachado não é tocado
set local role authenticated;
select pg_temp.act(pg_temp.ana());
select public.set_notification_prefs('{"dayShiftReminder":"eve_21h"}'::jsonb);
reset role;
select ok(pg_temp.gen(interval '20 days') > 0, 'preferência mudou: reagenda');
select is(pg_temp.remind_at(pg_temp.ana(), pg_temp.sa(8)), pg_temp.at(7, '21:00'), 'véspera às 21h');
select is((select count(*)::int from public.notifications where dedupe_key = 'reminder:' || pg_temp.sa(8)), 1, 'continua um só');
update public.notifications set sent_at = now() where dedupe_key = 'reminder:' || pg_temp.sa(6);
set local role authenticated;
select pg_temp.act(pg_temp.beto());
select public.set_notification_prefs('{"dayShiftReminder":"eve_21h"}'::jsonb);
reset role;
select pg_temp.gen(interval '20 days');
select is(pg_temp.remind_at(pg_temp.beto(), pg_temp.sa(6)), pg_temp.at(5, '20:00'), 'lembrete já despachado não é reagendado');
select is(pg_temp.remind_at(pg_temp.beto(), pg_temp.sb(9)), pg_temp.at(8, '21:00'), 'os ainda não despachados seguem a nova preferência');
set local role authenticated;
select pg_temp.act(pg_temp.ana());
select public.set_notification_prefs('{"dayShiftReminder":"off"}'::jsonb);
reset role;
select pg_temp.gen(interval '20 days');
select is(pg_temp.reminders(pg_temp.ana(), pg_temp.sa(8)), 0, 'lembrete desligado: removido');

-- ---------------------------------------------------------------------------------------------
-- Despacho do push (Edge Function): reivindica as vencidas e devolve uma linha por inscrição
-- ---------------------------------------------------------------------------------------------
select pg_temp.clear();
insert into public.notifications (user_id, type, title, body, send_at, sent_at) values
  (pg_temp.beto()::uuid, 'swap_request', 'Vencida do Beto', 'x', now() - interval '1 minute', null),
  (pg_temp.carla()::uuid, 'swap_request', 'Vencida da Carla', 'x', now() - interval '1 minute', null),
  (pg_temp.beto()::uuid, 'swap_request', 'Futura do Beto', 'x', now() + interval '1 hour', null),
  (pg_temp.beto()::uuid, 'swap_request', 'Já enviada', 'x', now() - interval '1 hour', now() - interval '30 minutes');
select is((select count(*)::int from public.claim_due_notifications(10)), 9,
  'uma linha por inscrição (Beto tem 9 aparelhos); Carla, sem inscrição, não gera linha');
select is((select count(*)::int from public.notifications where sent_at is not null and title like 'Vencida%'), 2,
  'as duas vencidas foram marcadas como despachadas (a da Carla fica só no app)');
select is((select sent_at is null from public.notifications where title = 'Futura do Beto'), true, 'a futura continua pendente');
select is((select count(*)::int from public.claim_due_notifications(10)), 0, 'a segunda execução não reenvia');

select * from finish();
rollback;
