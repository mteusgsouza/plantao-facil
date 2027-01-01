-- Escala individual (P-09, V-08, A-22). Roda com: npx supabase test db
-- A = Ana (dona das escalas pessoais; também membro do Grupo Um), B = Beto (sem relação), C = Carla (gerente do Grupo Um,
-- grupo em comum com Ana). Datas relativas a hoje (America/Sao_Paulo): D+n = n dias depois de hoje.
--   P1 "Hospital X" (Ana): 07h–19h em D-2, D, D+2, D+4, D+6...   P2 "Clínica Y" (Ana): 19h–07h em D, D+2, D+4...
--   Grupo Um, Ana (equipe): 19h–07h em D+1, D+3, D+5...
begin;

select plan(127);

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.email,
       json_build_object('full_name', u.email)::jsonb, now(), now()
from (values
  ('11111111-1111-1111-1111-111111111111', 'ana@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'beto@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'carla@example.test')
) as u(id, email);

create function pg_temp.act(u text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true)
$$;
create function pg_temp.at(p_days int, p_time text) returns timestamptz language sql as $$
  select (date_trunc('day', now() at time zone 'America/Sao_Paulo') + make_interval(days => p_days) + p_time::interval)
         at time zone 'America/Sao_Paulo'
$$;
create function pg_temp.day(p_days int) returns text language sql as $$
  select to_char((now() at time zone 'America/Sao_Paulo')::date + p_days, 'YYYY-MM-DD') $$;
create function pg_temp.pat(p_days int, p_time text) returns jsonb language sql as $$
  select jsonb_build_object('kind', 'cycle', 'startTime', p_time, 'anchorStart', pg_temp.at(p_days, p_time),
                            'dutyHours', 12, 'cycleHours', 48, 'label', '12x36')
$$;
create function pg_temp.sid(p_pat uuid, p_ts timestamptz) returns text language sql as $$
  select 'sh_' || p_pat::text || '_' || to_char(p_ts at time zone 'America/Sao_Paulo', 'YYYYMMDDHH24')
$$;
create function pg_temp.k(p_key text) returns text language sql as $$ select current_setting('t.' || p_key) $$;
-- Plantão de P1 (07h) em D+n.
create function pg_temp.s1(p_days int) returns text language sql as $$
  select pg_temp.sid(pg_temp.k('pat1')::uuid, pg_temp.at(p_days, '07:00')) $$;
create function pg_temp.slot(p_days int, p_period text) returns jsonb language sql as $$
  select jsonb_build_object('date', pg_temp.day(p_days), 'period', p_period) $$;
create function pg_temp.ana() returns text language sql as $$ select '11111111-1111-1111-1111-111111111111' $$;
create function pg_temp.beto() returns text language sql as $$ select '22222222-2222-2222-2222-222222222222' $$;
create function pg_temp.carla() returns text language sql as $$ select '33333333-3333-3333-3333-333333333333' $$;

-- Leituras por cima do RLS e das permissões (security definer), para conferir o que o servidor guardou.
create function pg_temp.status_of(p_shift text) returns text language sql security definer as $$
  select o.status from public.shift_overrides o where o.id = p_shift $$;
create function pg_temp.overlap(p_from timestamptz, p_to timestamptz) returns boolean language sql security definer as $$
  select public.has_shift_overlap(pg_temp.ana()::uuid, p_from, p_to, '{}'::text[]) $$;
create function pg_temp.gen_count(p_shift text) returns int language sql security definer as $$
  select count(*)::int from public.generated_shift(p_shift) $$;
create function pg_temp.notif_count(p_shift text, p_from timestamptz, p_to timestamptz) returns int
language sql security definer as $$
  select count(*)::int from public.notif_user_shifts(pg_temp.ana()::uuid, p_from, p_to) s where s.shift_id = p_shift $$;
create function pg_temp.reminders(p_shift text) returns int language sql security definer as $$
  select count(*)::int from public.notifications n
   where n.user_id = pg_temp.ana()::uuid and n.dedupe_key = 'reminder:' || p_shift $$;
create function pg_temp.reminder_body(p_shift text) returns text language sql security definer as $$
  select n.body from public.notifications n
   where n.user_id = pg_temp.ana()::uuid and n.dedupe_key = 'reminder:' || p_shift $$;
create function pg_temp.notifs_in(p_group uuid) returns int language sql security definer as $$
  select count(*)::int from public.notifications n where n.group_id = p_group $$;
create function pg_temp.rx_reminders(p_group uuid) returns int language sql security definer as $$
  select count(*)::int from public.notifications n
   where n.user_id = pg_temp.ana()::uuid and n.dedupe_key like 'reminder:rx_%' and n.group_id = p_group $$;
create function pg_temp.gen_reminders(p_horizon interval) returns int language sql security definer as $$
  select public.generate_shift_reminders(p_horizon) $$;
create function pg_temp.su(p_sql text) returns void language plpgsql security definer as $$
begin execute p_sql; end $$;

set local role authenticated;

-- ---------------------------------------------------------------------------------------------
-- Preparação: Carla gerencia o Grupo Um; Ana entra com escala de equipe (19h em D+1, D+3...).
-- ---------------------------------------------------------------------------------------------
select pg_temp.act(pg_temp.carla());
select set_config('t.g1', public.create_group('Grupo Um', '07:00', '19:00', 1, 1)::text, true);
select set_config('t.code1', (select invite_code from public.groups where id = pg_temp.k('g1')::uuid), true);
select pg_temp.act(pg_temp.ana());
select set_config('t.jr', public.request_join(pg_temp.k('code1'), pg_temp.pat(1, '19:00'))::text, true);
select pg_temp.act(pg_temp.carla());
select public.decide_join_request(pg_temp.k('jr')::uuid, true);

-- ---------------------------------------------------------------------------------------------
-- Criar escalas pessoais (várias, com nome)
-- ---------------------------------------------------------------------------------------------
select pg_temp.act(pg_temp.ana());
select set_config('t.r1', public.create_personal_schedule('Hospital X', 'violet', pg_temp.pat(-2, '07:00'))::text, true);
select set_config('t.gp1', current_setting('t.r1')::jsonb ->> 'groupId', true);
select set_config('t.pat1', current_setting('t.r1')::jsonb ->> 'patternId', true);

select is((select kind from public.groups where id = pg_temp.k('gp1')::uuid), 'personal', 'grupo pessoal tem kind personal');
select is((select invite_code is null from public.groups where id = pg_temp.k('gp1')::uuid), true,
  'grupo pessoal não tem código de convite');
select is((select name || '|' || color from public.groups where id = pg_temp.k('gp1')::uuid), 'Hospital X|violet',
  'nome e cor escolhidos');
select is((select role || '|' || on_duty::text from public.group_members where group_id = pg_temp.k('gp1')::uuid),
  'manager|true', 'a dona é a única gerente e faz plantão');
select is((select count(*) from public.schedule_patterns where group_id = pg_temp.k('gp1')::uuid and active), 1::bigint,
  'uma regra ativa');
select is(pg_temp.gen_count(pg_temp.s1(2)), 1, 'generated_shift resolve o plantão da escala pessoal');

-- Segunda escala pessoal (outro emprego), sem bater com a primeira nem com o Grupo Um.
select set_config('t.r2', public.create_personal_schedule('Clínica Y', 'lime', pg_temp.pat(0, '19:00'))::text, true);
select set_config('t.gp2', current_setting('t.r2')::jsonb ->> 'groupId', true);
select is((select count(*) from public.groups where kind = 'personal' and created_by = pg_temp.ana()::uuid), 2::bigint,
  'a pessoa pode ter várias escalas pessoais');

-- Sobreposição não bloqueia o cadastro (com a escala pessoal 1 e com o Grupo Um): o app só avisa (P-09).
select lives_ok(
  $$ select public.create_personal_schedule('Bate', 'sky', pg_temp.pat(0, '07:00')) $$,
  'escala que se sobrepõe a outra pessoal é aceita');
select lives_ok(
  $$ select public.create_personal_schedule('Bate com equipe', 'sky', pg_temp.pat(1, '19:00')) $$,
  'escala que se sobrepõe ao grupo de equipe é aceita');
select public.delete_personal_schedule(g.id) from public.groups g
 where g.kind = 'personal' and g.created_by = pg_temp.ana()::uuid and g.name in ('Bate', 'Bate com equipe');
select is((select count(*) from public.groups where kind = 'personal' and created_by = pg_temp.ana()::uuid), 2::bigint,
  'excluir as que batem não mexe nas outras');
select throws_ok(
  $$ select public.create_personal_schedule('  ', 'sky', pg_temp.pat(3, '07:00')) $$,
  'P0001', 'Informe o nome da escala (até 80 letras).', 'nome obrigatório');
select throws_ok(
  $$ select public.create_personal_schedule('Cor', 'pink', pg_temp.pat(3, '07:00')) $$,
  'P0001', 'Cor inválida.', 'cor fora da paleta');
select throws_ok(
  $$ select public.create_personal_schedule('Sem regra', 'sky', '{"kind":"x"}'::jsonb) $$,
  'P0001', 'Tipo de escala inválido.', 'regra inválida');

-- Mudar a regra (direto): a anterior fica inativa com ended_at. Novo ciclo de 96h (19h em D, D+4, D+8...).
select public.set_personal_schedule(pg_temp.k('gp2')::uuid,
  jsonb_build_object('kind', 'cycle', 'startTime', '19:00', 'anchorStart', pg_temp.at(0, '19:00'),
                     'dutyHours', 12, 'cycleHours', 96, 'label', '12x84'));
select is((select count(*) from public.schedule_patterns where group_id = pg_temp.k('gp2')::uuid and active), 1::bigint,
  'mudar a escala deixa uma regra ativa');
select is((select count(*) from public.schedule_patterns
            where group_id = pg_temp.k('gp2')::uuid and not active and ended_at is not null), 1::bigint,
  'a regra anterior fica inativa com ended_at');
-- Corrigir o horário passando por cima da outra escala (P1 e Grupo Um) e voltar: sempre direto.
select lives_ok(
  $$ select public.set_personal_schedule(pg_temp.k('gp2')::uuid, pg_temp.pat(0, '07:00')) $$,
  'mudar a escala para o horário de outra pessoal é aceito');
select lives_ok(
  $$ select public.set_personal_schedule(pg_temp.k('gp2')::uuid, pg_temp.pat(1, '19:00')) $$,
  'mudar a escala para o horário do grupo de equipe é aceito');
select lives_ok(
  $$ select public.set_personal_schedule(pg_temp.k('gp2')::uuid,
       jsonb_build_object('kind', 'cycle', 'startTime', '19:00', 'anchorStart', pg_temp.at(0, '19:00'),
                          'dutyHours', 12, 'cycleHours', 96, 'label', '12x84')) $$,
  'com duas escalas batendo ainda dá para corrigir');
select throws_ok(
  $$ select public.set_personal_schedule(pg_temp.k('g1')::uuid, pg_temp.pat(5, '07:00')) $$,
  'P0001', 'Escala pessoal não encontrada.', 'set_personal_schedule não vale para grupo de equipe');

-- ---------------------------------------------------------------------------------------------
-- Folga direta
-- ---------------------------------------------------------------------------------------------
select is(pg_temp.notif_count(pg_temp.s1(2), pg_temp.at(2, '00:00'), pg_temp.at(2, '23:00')), 1,
  'o plantão pessoal conta nas consultas de lembrete');
select public.set_personal_day_off(pg_temp.s1(2), true);
select is(pg_temp.status_of(pg_temp.s1(2)), 'day_off', 'folga direta vira day_off');
select is(pg_temp.overlap(pg_temp.at(2, '08:00'), pg_temp.at(2, '09:00')), false, 'folga não bloqueia sobreposição');
select public.set_personal_day_off(pg_temp.s1(2), false);
select is(pg_temp.status_of(pg_temp.s1(2)), 'scheduled', 'desfazer a folga volta ao normal');
select is(pg_temp.overlap(pg_temp.at(2, '08:00'), pg_temp.at(2, '09:00')), true, '...e o plantão volta a bloquear');
select throws_ok(
  $$ select public.set_personal_day_off(pg_temp.s1(-2), true) $$,
  'P0001', 'Esse plantão já começou. Use falta ou atestado.', 'folga só em plantão que não começou');
select pg_temp.act(pg_temp.beto());
select throws_ok(
  $$ select public.set_personal_day_off(pg_temp.s1(2), true) $$,
  'P0001', 'Plantão não encontrado.', 'outra pessoa não mexe na folga da Ana');
select pg_temp.act(pg_temp.ana());

-- ---------------------------------------------------------------------------------------------
-- Falta e atestado (RPCs que já existem, agora valem no grupo pessoal)
-- ---------------------------------------------------------------------------------------------
select public.set_shift_absence(pg_temp.s1(-2), 'absence', 'não fui');
select is(pg_temp.status_of(pg_temp.s1(-2)), 'absent', 'falta pessoal vira absent');
select is((select type from public.shift_absences where shift_id = pg_temp.s1(-2)), 'absence', 'tipo guardado só para a dona');
select throws_ok(
  $$ select public.set_personal_day_off(pg_temp.s1(-2), true) $$,
  'P0001', 'Esse plantão tem falta ou atestado. Remova o registro antes.', 'folga não vale em plantão com falta');
select public.set_shift_absence(pg_temp.s1(6), 'medical_leave', 'atestado de teste');
select is(pg_temp.status_of(pg_temp.s1(6)), 'absent', 'atestado pessoal (a qualquer momento) vira absent');
select public.clear_shift_absence(pg_temp.s1(6));
select is(pg_temp.status_of(pg_temp.s1(6)), 'scheduled', 'remover o registro volta ao normal');
select is(pg_temp.notifs_in(pg_temp.k('gp1')::uuid), 0, 'a falta pessoal não avisa ninguém (nem a própria pessoa)');

-- ---------------------------------------------------------------------------------------------
-- Contatos pessoais
-- ---------------------------------------------------------------------------------------------
select lives_ok(
  $$ insert into public.personal_contacts (name, color, icon) values ('Dra. Marta', 'rose', 'heart') $$,
  'a pessoa cria um contato (nome livre, cor e ícone)');
select set_config('t.c1', (select id::text from public.personal_contacts where name = 'Dra. Marta'), true);
select is((select user_id from public.personal_contacts where id = pg_temp.k('c1')::uuid), pg_temp.ana()::uuid,
  'o contato é do usuário logado');
select throws_ok(
  $$ insert into public.personal_contacts (name, icon) values ('Caveira', 'skull') $$,
  '23514', null, 'ícone fora do conjunto fechado é recusado');
select throws_ok(
  $$ insert into public.personal_contacts (name, color) values ('Cor ruim', 'pink') $$,
  '23514', null, 'cor fora da paleta é recusada');
select throws_ok(
  $$ insert into public.personal_contacts (name) values ('  ') $$,
  '23514', null, 'nome vazio é recusado');
select throws_ok(
  $$ insert into public.personal_contacts (user_id, name) values ('22222222-2222-2222-2222-222222222222', 'Forjado') $$,
  '42501', null, 'não dá para criar contato em nome de outra pessoa');
select lives_ok(
  $$ update public.personal_contacts set name = 'Dra. Marta S.', icon = 'stethoscope' where id = pg_temp.k('c1')::uuid $$,
  'a pessoa edita o próprio contato');
select pg_temp.act(pg_temp.beto());
select is((select count(*) from public.personal_contacts), 0::bigint, 'outra pessoa não vê os contatos da Ana');
update public.personal_contacts set name = 'Invadido' where id = pg_temp.k('c1')::uuid;
delete from public.personal_contacts where id = pg_temp.k('c1')::uuid;
select lives_ok(
  $$ insert into public.personal_contacts (name) values ('Contato do Beto') $$, 'Beto tem os próprios contatos');
select set_config('t.cb', (select id::text from public.personal_contacts), true);
select pg_temp.act(pg_temp.ana());
select is((select name from public.personal_contacts where id = pg_temp.k('c1')::uuid), 'Dra. Marta S.',
  'outra pessoa não edita nem apaga o contato da Ana');

-- ---------------------------------------------------------------------------------------------
-- Troca pessoal (registrada pela própria pessoa, com contato e contrapartida)
-- ---------------------------------------------------------------------------------------------
select set_config('t.sw1',
  public.register_personal_swap(pg_temp.s1(4), pg_temp.k('c1')::uuid, 'troca combinada', pg_temp.slot(4, 'day') || '{"startTime": "08:00", "hours": 6}'::jsonb)::text, true);
select is(pg_temp.status_of(pg_temp.s1(4)), 'given_away', 'o plantão passado adiante vira given_away');
select is((select contact_id from public.personal_swaps where id = pg_temp.k('sw1')::uuid), pg_temp.k('c1')::uuid,
  'a troca guarda o contato');
select is((select count(*) from public.extra_shifts
            where group_id = pg_temp.k('gp1')::uuid and status = 'filled' and slots = 1 and period = 'day'), 1::bigint,
  'o plantão recebido entra como extra da própria escala');
select is((select count(*) from public.extra_assignments
            where group_id = pg_temp.k('gp1')::uuid and user_id = pg_temp.ana()::uuid and status = 'accepted'), 1::bigint,
  '...já aceito pela própria pessoa');
select is(pg_temp.overlap(pg_temp.at(4, '15:00'), pg_temp.at(4, '16:00')), false,
  'o plantão passado adiante deixa de bloquear o horário');
select is(pg_temp.overlap(pg_temp.at(4, '09:00'), pg_temp.at(4, '10:00')), true,
  'o plantão recebido passa a bloquear o horário');
select is((select count(*) from public.extra_shifts
            where group_id = pg_temp.k('gp1')::uuid and starts_at = pg_temp.at(4, '08:00') and ends_at = pg_temp.at(4, '14:00')),
  1::bigint, 'o recebido guarda o início e a duração escolhidos');
select is(pg_temp.notif_count(pg_temp.s1(4), pg_temp.at(4, '00:00'), pg_temp.at(4, '23:00')), 0,
  'o plantão passado adiante sai dos lembretes');
select is(pg_temp.notifs_in(pg_temp.k('gp1')::uuid), 0, 'a troca pessoal não avisa ninguém');

-- Sobreposição bloqueia a troca (com plantão próprio e com o Grupo Um) e nada fica gravado.
select throws_like(
  $$ select public.register_personal_swap(pg_temp.s1(8), pg_temp.k('c1')::uuid, null, pg_temp.slot(8, 'night')) $$,
  'Você já tem plantão nesse horário%', 'recebido que bate com plantão pessoal é recusado');
select throws_like(
  $$ select public.register_personal_swap(pg_temp.s1(6), pg_temp.k('c1')::uuid, null, pg_temp.slot(6, 'day') || '{"startTime": "03:00", "hours": 6}'::jsonb) $$,
  'Você já tem plantão nesse horário%', 'recebido que bate com plantão do grupo é recusado');
select is(pg_temp.status_of(pg_temp.s1(6)), 'scheduled', 'a recusa não deixa o plantão alterado');
select throws_ok(
  $$ select public.register_personal_swap(pg_temp.s1(4), pg_temp.k('c1')::uuid, null, pg_temp.slot(4, 'day')) $$,
  'P0001', 'Esse plantão já foi trocado.', 'plantão já trocado não troca de novo');
select throws_ok(
  $$ select public.register_personal_swap(pg_temp.s1(6), pg_temp.k('cb')::uuid, null, pg_temp.slot(6, 'day')) $$,
  'P0001', 'Colega não encontrado.', 'contato de outra pessoa não vale');
select throws_ok(
  $$ select public.register_personal_swap(pg_temp.s1(6), pg_temp.k('c1')::uuid, null, '{"date":"2026-13-45","period":"day"}'::jsonb) $$,
  'P0001', 'Escolha o dia em que você vai pagar o plantão.', 'dia inválido na contrapartida');
select throws_ok(
  $$ select public.register_personal_swap(pg_temp.s1(6), pg_temp.k('c1')::uuid) $$,
  'P0001', 'Escolha o dia em que você vai pagar o plantão.', 'troca sem plantão recebido é recusada');
select throws_ok(
  format($f$ select public.register_personal_swap(pg_temp.s1(6), pg_temp.k('c1')::uuid, null,
    jsonb_build_object('date', %L, 'period', 'day')) $f$,
    to_char((date_trunc('month', pg_temp.at(6, '07:00') at time zone 'America/Sao_Paulo') + interval '1 month')::date, 'YYYY-MM-DD')),
  'P0001', 'O dia de pagar precisa ser no mesmo mês do plantão.', 'recebido em outro mês é recusado');
select throws_ok(
  $$ select public.register_personal_swap(pg_temp.s1(6), pg_temp.k('c1')::uuid, null,
       pg_temp.slot(6, 'day') || '{"startTime": "08:00", "hours": 30}'::jsonb) $$,
  'P0001', 'A duração do plantão deve ficar entre 1 e 24 horas.', 'duração fora do limite na troca');
select throws_ok(
  $$ select public.register_personal_swap(pg_temp.s1(6), pg_temp.k('c1')::uuid, null,
       pg_temp.slot(6, 'day') || '{"startTime": "25:00", "hours": 6}'::jsonb) $$,
  'P0001', 'Horário de início inválido.', 'horário inválido na troca');
select is(pg_temp.status_of(pg_temp.s1(6)), 'scheduled', 'as recusas não alteram o plantão');

-- Com quem trocou é opcional: sem pessoa a troca vale igual e se desfaz.
select set_config('t.sw0', public.register_personal_swap(pg_temp.s1(6), null, null,
  pg_temp.slot(6, 'day') || '{"startTime": "08:00", "hours": 6}'::jsonb)::text, true);
select is(pg_temp.status_of(pg_temp.s1(6)), 'given_away', 'troca sem dizer com quem vale');
select is((select contact_id is null and received_extra_id is not null from public.personal_swaps
            where id = pg_temp.k('sw0')::uuid), true, '...fica sem pessoa e com o plantão que ela paga');
select public.undo_personal_swap(pg_temp.k('sw0')::uuid);
select is(pg_temp.status_of(pg_temp.s1(6)), 'scheduled', '...e se desfaz');
select throws_ok(
  $$ select public.set_personal_day_off(pg_temp.s1(4), true) $$,
  'P0001', 'Esse plantão foi trocado. Desfaça a troca antes.', 'folga não vale em plantão trocado');
select throws_ok(
  $$ select public.set_shift_absence(pg_temp.s1(4), 'medical_leave') $$,
  'P0001', 'Esse plantão não está ativo.', 'atestado não vale em plantão trocado');

-- Segunda troca, em outro plantão, com o recebido no mesmo dia e duração de 8h.
select set_config('t.sw2', public.register_personal_swap(pg_temp.s1(6), pg_temp.k('c1')::uuid, null,
  pg_temp.slot(6, 'day') || '{"startTime": "08:00", "hours": 8}'::jsonb)::text, true);
select is(pg_temp.status_of(pg_temp.s1(6)), 'given_away', 'outra troca com contrapartida vale');
select is((select received_extra_id is not null from public.personal_swaps where id = pg_temp.k('sw2')::uuid), true,
  '...e cria o plantão recebido');

-- Lembretes: o plantão pessoal gera lembrete com o nome da escala; o passado adiante não; o recebido sim.
select pg_temp.gen_reminders(interval '10 days');
select is(pg_temp.reminders(pg_temp.s1(8)), 1, 'plantão pessoal gera lembrete');
select ok(pg_temp.reminder_body(pg_temp.s1(8)) like '%Hospital X', 'o lembrete traz o nome da escala pessoal');
select is(pg_temp.reminders(pg_temp.s1(4)), 0, 'plantão passado adiante não gera lembrete');
select is(pg_temp.reminders(pg_temp.s1(6)), 0, 'o outro plantão trocado também não');
select is(pg_temp.rx_reminders(pg_temp.k('gp1')::uuid), 2, 'plantões recebidos em troca geram lembrete');

-- ---------------------------------------------------------------------------------------------
-- Privacidade (V-08): ninguém vê escala, plantões, extras, trocas nem contatos pessoais
-- ---------------------------------------------------------------------------------------------
select pg_temp.act(pg_temp.beto());
select is((select count(*) from public.groups where kind = 'personal'), 0::bigint, 'Beto não vê escala pessoal alheia');
select is((select count(*) from public.group_members where group_id in (pg_temp.k('gp1')::uuid, pg_temp.k('gp2')::uuid)),
  0::bigint, 'Beto não vê o vínculo da escala pessoal');
select is((select count(*) from public.schedule_patterns where group_id in (pg_temp.k('gp1')::uuid, pg_temp.k('gp2')::uuid)),
  0::bigint, 'Beto não vê regras pessoais');
select is((select count(*) from public.personal_swaps), 0::bigint, 'Beto não vê trocas pessoais');
select is((select count(*) from public.group_people()), 1::bigint, 'Beto só enxerga a si mesmo');

select pg_temp.act(pg_temp.carla());
select is((select count(*) from public.groups where kind = 'personal'), 0::bigint,
  'gerente de grupo em comum não vê escala pessoal');
select is((select count(*) from public.group_members where group_id in (pg_temp.k('gp1')::uuid, pg_temp.k('gp2')::uuid)),
  0::bigint, 'gerente em comum não vê o vínculo pessoal');
select is((select count(*) from public.schedule_patterns where group_id in (pg_temp.k('gp1')::uuid, pg_temp.k('gp2')::uuid)),
  0::bigint, 'gerente em comum não vê regras pessoais');
select is((select count(*) from public.shift_overrides where group_id in (pg_temp.k('gp1')::uuid, pg_temp.k('gp2')::uuid)),
  0::bigint, 'gerente em comum não vê plantões trocados nem folgas pessoais');
select is((select count(*) from public.shift_absences where group_id in (pg_temp.k('gp1')::uuid, pg_temp.k('gp2')::uuid)),
  0::bigint, 'gerente em comum não vê faltas pessoais');
select is((select count(*) from public.extra_shifts where group_id in (pg_temp.k('gp1')::uuid, pg_temp.k('gp2')::uuid)),
  0::bigint, 'gerente em comum não vê plantões recebidos em troca');
select is((select count(*) from public.personal_swaps), 0::bigint, 'gerente em comum não vê trocas pessoais');
select is((select count(*) from public.personal_contacts), 0::bigint, 'gerente em comum não vê contatos pessoais');
select is((select count(*) from public.group_people()), 2::bigint, 'gerente em comum só enxerga a si e à Ana (membro do grupo)');
select is((select count(*) from public.find_group_by_invite('')), 0::bigint, 'grupo pessoal não é achado por código');

-- Desfazer a troca: só a dona; volta tudo.
select throws_ok(
  $$ select public.undo_personal_swap(pg_temp.k('sw1')::uuid) $$,
  'P0001', 'Troca não encontrada.', 'outra pessoa não desfaz a troca da Ana');
select pg_temp.act(pg_temp.ana());
select public.undo_personal_swap(pg_temp.k('sw1')::uuid);
select is(pg_temp.status_of(pg_temp.s1(4)), 'scheduled', 'desfazer a troca devolve o plantão');
select is((select count(*) from public.extra_shifts where group_id = pg_temp.k('gp1')::uuid), 1::bigint,
  '...e tira o plantão recebido (sobra só o da outra troca)');
select is((select count(*) from public.personal_swaps where id = pg_temp.k('sw1')::uuid), 0::bigint,
  '...e apaga o registro da troca');
select is(pg_temp.overlap(pg_temp.at(4, '15:00'), pg_temp.at(4, '16:00')), true, '...e o plantão volta a bloquear');

-- Apagar o contato mantém a troca registrada (contato nulo).
delete from public.personal_contacts where id = pg_temp.k('c1')::uuid;
select is((select count(*) from public.personal_swaps where id = pg_temp.k('sw2')::uuid and contact_id is null), 1::bigint,
  'apagar o contato mantém a troca, sem contato');
select public.undo_personal_swap(pg_temp.k('sw2')::uuid);
select is(pg_temp.status_of(pg_temp.s1(6)), 'scheduled', 'a troca sem contato também se desfaz');

-- ---------------------------------------------------------------------------------------------
-- Guardas: o grupo pessoal não tem trocas com colegas, extras, ofertas, folga por pedido, entrada nem membros
-- ---------------------------------------------------------------------------------------------
select throws_ok(
  $$ select public.create_extra(pg_temp.k('gp1')::uuid, pg_temp.day(9)::date, 'day', 1, array[pg_temp.ana()::uuid]) $$,
  'P0001', 'A escala pessoal não tem pedidos, trocas com colegas, extras nem convites.', 'create_extra recusado no grupo pessoal');
select throws_ok(
  $$ select public.request_leave(array[pg_temp.s1(8)], 'other') $$,
  'P0001', 'A escala pessoal não tem pedidos, trocas com colegas, extras nem convites.', 'pedido de folga recusado (a folga é direta)');
select throws_ok(
  $$ select pg_temp.su($q$ insert into public.swap_requests (group_id, kind, requester_id, target_id, requester_shift_id, message, expires_at)
       values (current_setting('t.gp1')::uuid, 'swap', '11111111-1111-1111-1111-111111111111',
               '22222222-2222-2222-2222-222222222222', 'x', 'm', now() + interval '1 day') $q$) $$,
  'P0001', 'A escala pessoal não tem pedidos, trocas com colegas, extras nem convites.', 'pedido de troca recusado por trigger');
select throws_ok(
  $$ select pg_temp.su($q$ insert into public.extra_offers (group_id, user_id, slots)
       values (current_setting('t.gp1')::uuid, '11111111-1111-1111-1111-111111111111', '[{"date":"2030-01-01","period":"day"}]') $q$) $$,
  'P0001', 'A escala pessoal não tem pedidos, trocas com colegas, extras nem convites.', 'oferta de extra recusada por trigger');
select throws_ok(
  $$ select pg_temp.su($q$ insert into public.group_join_requests (group_id, user_id, pattern)
       values (current_setting('t.gp1')::uuid, '22222222-2222-2222-2222-222222222222', '{"kind":"cycle"}') $q$) $$,
  'P0001', 'A escala pessoal não tem pedidos, trocas com colegas, extras nem convites.', 'pedido de entrada recusado por trigger');
select throws_ok(
  $$ select pg_temp.su($q$ insert into public.extra_shifts (group_id, date, period, starts_at, ends_at, slots)
       values (current_setting('t.gp1')::uuid, current_date, 'day', now(), now() + interval '12 hours', 1) $q$) $$,
  'P0001', 'A escala pessoal não tem pedidos, trocas com colegas, extras nem convites.', 'extra avulso recusado por trigger');
select throws_ok(
  $$ select public.set_my_on_duty(pg_temp.k('gp1')::uuid, false) $$,
  'P0001', 'A escala pessoal é só sua: não tem outros membros nem mudança de papel.', 'a dona não deixa de fazer plantão');
select throws_ok(
  $$ select pg_temp.su($q$ insert into public.group_members (group_id, user_id, role)
       values (current_setting('t.gp1')::uuid, '22222222-2222-2222-2222-222222222222', 'member') $q$) $$,
  'P0001', 'A escala pessoal é só sua: não tem outros membros nem mudança de papel.', 'ninguém entra na escala pessoal');
select throws_ok(
  $$ select pg_temp.su($q$ update public.group_members set role = 'member'
       where group_id = current_setting('t.gp1')::uuid $q$) $$,
  'P0001', 'A escala pessoal é só sua: não tem outros membros nem mudança de papel.', 'a dona continua gerente');
select lives_ok(
  $$ update public.groups set name = 'Hospital X (noite)', color = 'orange', day_start = '08:00' where id = pg_temp.k('gp1')::uuid $$,
  'a dona edita nome, cor e turnos pelo update por coluna');
select throws_ok(
  $$ update public.groups set kind = 'team' where id = pg_temp.k('gp1')::uuid $$,
  '42501', null, 'kind não muda pelo app');

-- Regressão: grupo de equipe continua funcionando.
select pg_temp.act(pg_temp.carla());
select lives_ok(
  $$ select public.set_my_on_duty(pg_temp.k('g1')::uuid, false) $$, 'gerente de equipe ainda liga e desliga o plantão');
select lives_ok(
  $$ select public.set_member_role(pg_temp.k('g1')::uuid, pg_temp.ana()::uuid, 'manager') $$,
  'gerente de equipe ainda muda papéis');
select pg_temp.act(pg_temp.ana());
select throws_ok(
  $$ select public.end_personal_schedule(pg_temp.k('g1')::uuid) $$,
  'P0001', 'Escala pessoal não encontrada.', 'grupo de equipe não é escala pessoal');

-- Regressão: extra de equipe que bate com plantão de escala pessoal (P1 07h em D+10) não pode ser aceito.
select pg_temp.act(pg_temp.carla());
select set_config('t.xe', public.create_extra(pg_temp.k('g1')::uuid, pg_temp.day(10)::date, 'day', 1,
  array[pg_temp.ana()::uuid])::text, true);
select pg_temp.act(pg_temp.ana());
select throws_ok(
  $$ select public.respond_extra(pg_temp.k('xe')::uuid, true) $$,
  'P0001', 'Você já tem plantão nesse horário.', 'extra de equipe não é aceito sobre plantão de escala pessoal');

-- ---------------------------------------------------------------------------------------------
-- Encerrar e excluir
-- ---------------------------------------------------------------------------------------------
select pg_temp.act(pg_temp.beto());
select throws_ok(
  $$ select public.end_personal_schedule(pg_temp.k('gp2')::uuid) $$,
  'P0001', 'Escala pessoal não encontrada.', 'outra pessoa não encerra a escala da Ana');
select throws_ok(
  $$ select public.delete_personal_schedule(pg_temp.k('gp2')::uuid) $$,
  'P0001', 'Escala pessoal não encontrada.', 'outra pessoa não exclui a escala da Ana');
select pg_temp.act(pg_temp.ana());
select is(public.end_personal_schedule(pg_temp.k('gp2')::uuid), true, 'encerrar devolve true se havia regra ativa');
select is((select count(*) from public.schedule_patterns where group_id = pg_temp.k('gp2')::uuid and active), 0::bigint,
  '...e nenhuma regra fica ativa');
select is((select count(*) from public.schedule_patterns
            where group_id = pg_temp.k('gp2')::uuid and not active and ended_at is not null), 5::bigint,
  '...com ended_at nas regras (os plantões passados ficam)');
select is(public.end_personal_schedule(pg_temp.k('gp2')::uuid), false, 'encerrar de novo devolve false');
select public.delete_personal_schedule(pg_temp.k('gp2')::uuid);
select is((select count(*) from public.groups where id = pg_temp.k('gp2')::uuid), 0::bigint, 'excluir apaga a escala');
select is((select count(*) from public.schedule_patterns where group_id = pg_temp.k('gp2')::uuid), 0::bigint,
  '...com as regras');

-- ---------------------------------------------------------------------------------------------
-- Sem sessão e anon
-- ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('role', 'authenticated')::text, true);
select throws_ok(
  $$ select public.create_personal_schedule('Sem login', 'sky', pg_temp.pat(30, '07:00')) $$,
  'P0001', 'Faça login para continuar.', 'criar exige auth.uid()');
select throws_ok(
  $$ select public.register_personal_swap('x', gen_random_uuid()) $$,
  'P0001', 'Faça login para continuar.', 'trocar exige auth.uid()');

reset role;
set local role anon;
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
select throws_ok(
  $$ select public.create_personal_schedule('Anon', 'sky', '{}'::jsonb) $$,
  '42501', null, 'anon não executa create_personal_schedule');
select throws_ok(
  $$ select public.register_personal_swap('x', gen_random_uuid()) $$,
  '42501', null, 'anon não executa register_personal_swap');
select throws_ok(
  $$ select public.set_personal_day_off('x', true) $$,
  '42501', null, 'anon não executa set_personal_day_off');
select throws_ok(
  $$ select count(*) from public.personal_contacts $$,
  '42501', null, 'anon não lê contatos pessoais');

reset role;
-- Funções internas não são executáveis pelo app.
set local role authenticated;
select pg_temp.act(pg_temp.ana());
select hasnt_function('public', 'personal_check_overlap', 'personal_check_overlap não existe mais (P-09)');
select throws_ok($$ select public.is_personal_group(gen_random_uuid()) $$, '42501', null,
  'o app não executa is_personal_group');
reset role;

select * from finish();

rollback;
