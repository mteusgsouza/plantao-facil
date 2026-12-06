-- Fase 8 · parte 2: quem cria cada notificação e os lembretes de plantão. Regras: N-01..N-07, V-06, A-17.
--
-- DECISÃO: triggers `after insert/update` nas tabelas dos eventos, em vez de recriar cada RPC com `create or
-- replace`. Motivos: (1) a notificação nasce na MESMA transação do evento, sem exceção: não há caminho de escrita que a
-- esqueça (nem uma RPC futura); (2) nenhuma RPC já aplicada em produção é reescrita (as migrations antigas não são
-- editadas e não há risco de divergir delas); (3) cada regra fica num lugar só. Custo: o trigger não conhece a RPC, só
-- a linha; por isso usa `auth.uid()` (o token do ator) para não avisar quem fez a ação e olha a transição de status.
-- Todas as funções abaixo são `security definer` com `search_path ''`; só as de leitura do app têm `execute` para
-- `authenticated` (migration anterior). Os helpers daqui ficam sem execute para o app.
--
-- PRIVACIDADE (V-06): o texto de falta/atestado NUNCA diz o tipo ("Ausência registrada"): o aviso aparece na tela
-- bloqueada. Quem pode ver o tipo (a pessoa e os gerentes) o vê dentro do app. Corpo só com o que o destinatário já vê.

-- ---------------------------------------------------------------------------------------------
-- Helpers de texto
-- ---------------------------------------------------------------------------------------------

create or replace function public.notif_user_name(p_user uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(nullif(btrim((select p.full_name from public.profiles p where p.id = p_user)), ''), 'Alguém');
$$;

create or replace function public.notif_group_name(p_group uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select g.name from public.groups g where g.id = p_group), 'o grupo');
$$;

-- "07h" ou "07h30", no fuso `p_tz`.
create or replace function public.notif_hour(p_ts timestamptz, p_tz text)
returns text
language sql
stable
set search_path = ''
as $$
  select case when extract(minute from p_ts at time zone p_tz) = 0
              then to_char(p_ts at time zone p_tz, 'HH24"h"')
              else to_char(p_ts at time zone p_tz, 'HH24"h"MI') end;
$$;

-- "ter, 02/12", no fuso `p_tz`.
create or replace function public.notif_day(p_ts timestamptz, p_tz text)
returns text
language sql
stable
set search_path = ''
as $$
  select (array['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'])[extract(dow from p_ts at time zone p_tz)::int + 1]
         || ', ' || to_char(p_ts at time zone p_tz, 'DD/MM');
$$;

-- ---------------------------------------------------------------------------------------------
-- Plantões da pessoa com turno (para silêncio pós-noturno e lembretes)
-- ---------------------------------------------------------------------------------------------

-- Plantões ATIVOS da pessoa (em qualquer grupo) que tocam [p_from, p_to): gerados pelas regras dela e sem troca, os que
-- mudaram de mãos e estão com ela (scheduled/swapped: falta e folga ficam de fora) e extras aceitos e não cancelados.
create or replace function public.notif_user_shifts(p_user uuid, p_from timestamptz, p_to timestamptz)
returns table (
  shift_id text, group_id uuid, starts_at timestamptz, ends_at timestamptz, period text, is_extra boolean, tz text
)
language sql
stable
set search_path = ''
as $$
  select gen.id, gen.group_id, gen.starts_at, gen.ends_at, gen.period, false, gen.tz
    from (
      select 'sh_' || sp.id::text || '_' || to_char(st at time zone g.timezone, 'YYYYMMDDHH24') as id,
             sp.group_id, st as starts_at,
             st + make_interval(secs => sp.duty_hours * 3600) as ends_at,
             case when (st at time zone g.timezone)::time >= g.day_start
                   and (st at time zone g.timezone)::time < g.night_start then 'day' else 'night' end as period,
             g.timezone as tz
        from public.schedule_patterns sp
        join public.groups g on g.id = sp.group_id
        cross join lateral public.pattern_starts(sp, p_from - interval '48 hours', p_to) st
       where sp.user_id = p_user and (sp.active or st < sp.ended_at)
    ) gen
   where gen.ends_at > p_from and gen.starts_at < p_to
     and not exists (select 1 from public.shift_overrides o where o.id = gen.id)
  union all
  select o.id, o.group_id, o.starts_at, o.ends_at, o.period, false, g.timezone
    from public.shift_overrides o
    join public.groups g on g.id = o.group_id
   where o.assigned_user_id = p_user and o.status in ('scheduled', 'swapped')
     and o.starts_at < p_to and o.ends_at > p_from
  union all
  select 'rx_' || e.id::text || '_' || a.user_id::text, e.group_id, e.starts_at, e.ends_at, e.period, true, g.timezone
    from public.extra_assignments a
    join public.extra_shifts e on e.id = a.extra_id
    join public.groups g on g.id = e.group_id
   where a.user_id = p_user and a.status = 'accepted' and e.status <> 'cancelled'
     and e.starts_at < p_to and e.ends_at > p_from;
$$;

-- ---------------------------------------------------------------------------------------------
-- Criação de notificações (internas)
-- ---------------------------------------------------------------------------------------------

-- Avisa uma pessoa. `send_at` segue N-03..N-05: respeita o silêncio dela (sono e pós-noturno), exceto urgente (o
-- plantão ou turno envolvido começa em menos de 12h) quando ela permite urgentes. Duplicata (mesma `dedupe_key`) é ignorada.
create or replace function public.notify_user(
  p_user uuid, p_group uuid, p_type text, p_title text, p_body text, p_link text,
  p_event_at timestamptz default null, p_dedupe text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pref public.notification_prefs;
  v_tz text;
  v_urgent boolean := p_event_at is not null and p_event_at > now() and p_event_at < now() + interval '12 hours';
  v_ends timestamptz[] := '{}';
begin
  select * into v_pref from public.notification_prefs np where np.user_id = p_user;
  if not found then
    v_pref.quiet_start := '22:00';
    v_pref.quiet_end := '07:00';
    v_pref.allow_urgent := true;
    v_pref.post_night_silence := true;
  end if;
  select coalesce(p.timezone, 'America/Sao_Paulo') into v_tz from public.profiles p where p.id = p_user;
  v_tz := coalesce(v_tz, 'America/Sao_Paulo');
  if v_pref.post_night_silence then
    select coalesce(array_agg(s.ends_at), '{}') into v_ends
      from public.notif_user_shifts(p_user, now() - interval '3 days', now() + interval '3 days') s
     where s.period = 'night';
  end if;

  insert into public.notifications (user_id, group_id, type, title, body, link, send_at, urgent, event_at, dedupe_key)
  values (
    p_user, p_group, p_type, left(p_title, 120), left(coalesce(p_body, ''), 300), p_link,
    public.notif_event_send_at(now(), v_pref.quiet_start, v_pref.quiet_end, v_pref.post_night_silence, v_ends,
                               v_urgent, v_pref.allow_urgent, v_tz),
    v_urgent, p_event_at, p_dedupe
  )
  on conflict (user_id, dedupe_key) do nothing;
end;
$$;

-- Avisa os gerentes do grupo (menos `p_skip`, em geral quem fez a ação).
create or replace function public.notify_managers(
  p_group uuid, p_skip uuid, p_type text, p_title text, p_body text, p_link text, p_event_at timestamptz default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m uuid;
begin
  for v_m in
    select gm.user_id from public.group_members gm
     where gm.group_id = p_group and gm.role = 'manager' and gm.user_id is distinct from p_skip
  loop
    perform public.notify_user(v_m, p_group, p_type, p_title, p_body, p_link, p_event_at);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Triggers: entrada em grupo e mudança de escala (G-04, G-05)
-- ---------------------------------------------------------------------------------------------

create or replace function public.trg_notify_pattern_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_join boolean := tg_table_name = 'group_join_requests';
  v_group text := public.notif_group_name(new.group_id);
  v_why text := case when new.note is not null then ' Motivo: ' || new.note else '' end;
begin
  if tg_op = 'INSERT' then
    if new.status = 'pending' then
      perform public.notify_managers(
        new.group_id, auth.uid(), 'pattern_request',
        case when v_join then 'Pedido para entrar no grupo' else 'Pedido de mudança de escala' end,
        public.notif_user_name(new.user_id) || case when v_join then ' quer entrar em ' else ' pediu mudar a escala em ' end
          || v_group || '.',
        '/gerente/pedidos?tab=escalas');
    end if;
  elsif old.status = 'pending' and new.status in ('approved', 'rejected') and new.user_id is distinct from auth.uid() then
    perform public.notify_user(
      new.user_id, new.group_id, 'pattern_decision',
      case when new.status = 'approved'
           then (case when v_join then 'Entrada aprovada' else 'Escala aprovada' end)
           else (case when v_join then 'Entrada recusada' else 'Mudança de escala recusada' end) end,
      case when new.status = 'approved'
           then (case when v_join then 'Você agora faz parte de ' || v_group || '.'
                      else 'Sua nova escala em ' || v_group || ' foi aprovada.' end)
           else (case when v_join then 'O gerente de ' || v_group || ' recusou seu pedido.'
                      else 'O gerente de ' || v_group || ' recusou sua mudança de escala.' end) || v_why end,
      case when new.status = 'approved' then '/calendario' else '/escala' end);
  end if;
  return null;
end;
$$;

drop trigger if exists group_join_requests_notify on public.group_join_requests;
create trigger group_join_requests_notify
  after insert or update of status on public.group_join_requests
  for each row execute function public.trg_notify_pattern_request();

drop trigger if exists pattern_requests_notify on public.pattern_requests;
create trigger pattern_requests_notify
  after insert or update of status on public.pattern_requests
  for each row execute function public.trg_notify_pattern_request();

-- ---------------------------------------------------------------------------------------------
-- Triggers: trocas, desfazer e devolução (T-01..T-07)
-- ---------------------------------------------------------------------------------------------

create or replace function public.trg_notify_swap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_what text := case new.kind when 'undo' then 'para desfazer a troca' when 'return' then 'de devolução' else 'de troca' end;
begin
  if tg_op = 'INSERT' then
    if new.status = 'pending' then
      perform public.notify_user(
        new.target_id, new.group_id, 'swap_request',
        case new.kind when 'undo' then 'Pedido para desfazer troca' when 'return' then 'Pedido de devolução de plantão'
                      else 'Pedido de troca' end,
        public.notif_user_name(new.requester_id) || case new.kind
          when 'undo' then ' pediu para desfazer a troca de plantão.'
          when 'return' then ' pediu um plantão de volta.'
          else ' pediu para trocar plantão com você.' end,
        '/pedidos?tab=trocas', new.expires_at);
    end if;
  elsif old.status = 'pending' and new.status in ('accepted', 'rejected', 'expired') then
    perform public.notify_user(
      new.requester_id, new.group_id, 'swap_response',
      case new.status when 'accepted' then 'Pedido aceito' when 'rejected' then 'Pedido recusado' else 'Pedido expirado' end,
      case new.status
        when 'expired' then 'Seu pedido ' || v_what || ' expirou: o plantão mudou ou já começou.'
        else public.notif_user_name(new.target_id) || case new.status when 'accepted' then ' aceitou' else ' recusou' end
             || ' seu pedido ' || v_what || '.' end,
      '/pedidos?tab=trocas', new.expires_at);
  end if;
  return null;
end;
$$;

drop trigger if exists swap_requests_notify on public.swap_requests;
create trigger swap_requests_notify
  after insert or update of status on public.swap_requests
  for each row execute function public.trg_notify_swap();

-- ---------------------------------------------------------------------------------------------
-- Triggers: folgas (E-01)
-- ---------------------------------------------------------------------------------------------

create or replace function public.trg_notify_leave()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'pending' then
      perform public.notify_managers(
        new.group_id, auth.uid(), 'leave_request', 'Novo pedido de folga',
        public.notif_user_name(new.user_id) || ' pediu folga em ' || cardinality(new.shift_ids)
          || case when cardinality(new.shift_ids) = 1 then ' plantão.' else ' plantões.' end,
        '/gerente/pedidos?tab=folgas');
    end if;
  elsif old.status = 'pending' and new.status in ('approved', 'rejected') and new.user_id is distinct from auth.uid() then
    perform public.notify_user(
      new.user_id, new.group_id, 'leave_decision',
      case new.status when 'approved' then 'Folga aprovada' else 'Folga recusada' end,
      case new.status when 'approved' then 'O gerente aprovou seu pedido de folga.'
           else 'O gerente recusou seu pedido de folga.'
             || case when new.manager_note is not null then ' Motivo: ' || new.manager_note else '' end end,
      '/pedidos?tab=folgas');
  end if;
  return null;
end;
$$;

drop trigger if exists leave_requests_notify on public.leave_requests;
create trigger leave_requests_notify
  after insert or update of status on public.leave_requests
  for each row execute function public.trg_notify_leave();

-- ---------------------------------------------------------------------------------------------
-- Triggers: falta e atestado (V-06: o texto não diz o tipo)
-- ---------------------------------------------------------------------------------------------

create or replace function public.trg_notify_absence()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shift public.shift_overrides;
  v_tz text;
  v_when text;
  v_by_self boolean := new.created_by is null or new.created_by = new.user_id;
  v_title text := case when tg_op = 'INSERT' then 'Ausência registrada' else 'Registro de ausência atualizado' end;
begin
  select * into v_shift from public.shift_overrides o where o.id = new.shift_id;
  select g.timezone into v_tz from public.groups g where g.id = new.group_id;
  v_tz := coalesce(v_tz, 'America/Sao_Paulo');
  v_when := coalesce(public.notif_day(v_shift.starts_at, v_tz), 'um plantão');
  if v_by_self then
    perform public.notify_managers(
      new.group_id, auth.uid(), 'absence', v_title,
      public.notif_user_name(new.user_id) || ' registrou uma ausência no plantão de ' || v_when || '.',
      '/plantao/' || new.shift_id);
  elsif new.user_id is distinct from auth.uid() then
    perform public.notify_user(
      new.user_id, new.group_id, 'absence', v_title,
      'O gerente registrou uma ausência no seu plantão de ' || v_when || '.',
      '/plantao/' || new.shift_id);
  end if;
  return null;
end;
$$;

drop trigger if exists shift_absences_notify_insert on public.shift_absences;
create trigger shift_absences_notify_insert
  after insert on public.shift_absences
  for each row execute function public.trg_notify_absence();

drop trigger if exists shift_absences_notify_update on public.shift_absences;
create trigger shift_absences_notify_update
  after update on public.shift_absences
  for each row when (old.type is distinct from new.type)
  execute function public.trg_notify_absence();

-- ---------------------------------------------------------------------------------------------
-- Triggers: plantão extra (E-02, E-04)
-- ---------------------------------------------------------------------------------------------

-- "diurno ter, 02/12 · 07h–19h" do extra.
create or replace function public.notif_extra_label(p_extra public.extra_shifts)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case p_extra.period when 'day' then 'diurno ' else 'noturno ' end
         || public.notif_day(p_extra.starts_at, g.timezone) || ' · '
         || public.notif_hour(p_extra.starts_at, g.timezone) || '–' || public.notif_hour(p_extra.ends_at, g.timezone)
    from public.groups g where g.id = p_extra.group_id;
$$;

-- Convite: só quem foi convidado (pendente), nunca quem aceitou por oferta aprovada.
create or replace function public.trg_notify_extra_invite()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_extra public.extra_shifts;
begin
  if new.status = 'pending' and new.user_id is distinct from auth.uid() then
    select * into v_extra from public.extra_shifts e where e.id = new.extra_id;
    perform public.notify_user(
      new.user_id, new.group_id, 'extra_invite', 'Convite de plantão extra',
      public.notif_group_name(new.group_id) || ' · ' || public.notif_extra_label(v_extra) || '. Responda no app.',
      '/pedidos?tab=extras', v_extra.starts_at);
  end if;
  return null;
end;
$$;

drop trigger if exists extra_assignments_notify on public.extra_assignments;
create trigger extra_assignments_notify
  after insert on public.extra_assignments
  for each row execute function public.trg_notify_extra_invite();

-- Extra preenchido (gerentes e quem aceitou) ou cancelado (quem aceitou e quem ainda não respondeu).
create or replace function public.trg_notify_extra_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_label text := public.notif_extra_label(new);
  v_group text := public.notif_group_name(new.group_id);
  v_a record;
begin
  if new.status = 'filled' then
    perform public.notify_managers(
      new.group_id, auth.uid(), 'extra_response', 'Plantão extra preenchido',
      v_group || ' · ' || v_label || ': todas as vagas foram preenchidas.', '/gerente/extra', new.starts_at);
    for v_a in
      select a.user_id from public.extra_assignments a
       where a.extra_id = new.id and a.status = 'accepted' and a.user_id is distinct from auth.uid()
         and not exists (select 1 from public.group_members m
                          where m.group_id = new.group_id and m.user_id = a.user_id and m.role = 'manager')
    loop
      perform public.notify_user(
        v_a.user_id, new.group_id, 'extra_response', 'Plantão extra confirmado',
        v_group || ' · ' || v_label || ': as vagas foram preenchidas e você está confirmado.',
        '/calendario', new.starts_at);
    end loop;
  elsif new.status = 'cancelled' then
    for v_a in
      select a.user_id from public.extra_assignments a
       where a.extra_id = new.id and a.status in ('accepted', 'pending') and a.user_id is distinct from auth.uid()
    loop
      perform public.notify_user(
        v_a.user_id, new.group_id, 'extra_response', 'Plantão extra cancelado',
        v_group || ' · o extra ' || v_label || ' foi cancelado.', '/pedidos?tab=extras', new.starts_at);
    end loop;
  end if;
  return null;
end;
$$;

drop trigger if exists extra_shifts_notify on public.extra_shifts;
create trigger extra_shifts_notify
  after update of status on public.extra_shifts
  for each row when (old.status is distinct from new.status)
  execute function public.trg_notify_extra_status();

-- Oferta de extra do membro: gerentes ao receber, a pessoa ao decidir.
create or replace function public.trg_notify_extra_offer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'pending' then
      perform public.notify_managers(
        new.group_id, auth.uid(), 'extra_offer', 'Oferta de extra',
        public.notif_user_name(new.user_id) || ' se ofereceu para ' || jsonb_array_length(new.slots)
          || case when jsonb_array_length(new.slots) = 1 then ' turno extra.' else ' turnos extras.' end,
        '/gerente/pedidos?tab=extras');
    end if;
  elsif old.status = 'pending' and new.status in ('approved', 'partially_approved', 'rejected')
        and new.user_id is distinct from auth.uid() then
    perform public.notify_user(
      new.user_id, new.group_id, 'extra_offer_decision',
      case new.status when 'approved' then 'Oferta de extra aprovada'
                      when 'partially_approved' then 'Oferta de extra aprovada em parte'
                      else 'Oferta de extra recusada' end,
      case new.status when 'rejected' then 'O gerente recusou sua oferta de extra.'
                      else 'O gerente aprovou sua oferta de extra. Veja os turnos no calendário.' end
        || case when new.manager_note is not null then ' Obs.: ' || new.manager_note else '' end,
      case when new.status = 'rejected' then '/pedidos?tab=extras' else '/calendario' end);
  end if;
  return null;
end;
$$;

drop trigger if exists extra_offers_notify on public.extra_offers;
create trigger extra_offers_notify
  after insert or update of status on public.extra_offers
  for each row execute function public.trg_notify_extra_offer();

-- ---------------------------------------------------------------------------------------------
-- Lembretes de plantão (N-01, N-02): idempotentes, para o cron chamar a cada hora
-- ---------------------------------------------------------------------------------------------

-- Lembretes desejados para os plantões que começam nos próximos `p_horizon`: um por pessoa e plantão ativo (regra +
-- trocas + extras aceitos; ausente e folga ficam de fora), com o horário já ajustado ao silêncio (computeShiftReminder).
create or replace function public.reminder_candidates(p_horizon interval default interval '3 days')
returns table (
  user_id uuid, shift_id text, group_id uuid, starts_at timestamptz, send_at timestamptz,
  title text, body text, link text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_u uuid;
  v_pref public.notification_prefs;
  v_tz text;
begin
  for v_u in
    select sp.user_id from public.schedule_patterns sp where sp.active or sp.ended_at > now() - interval '2 days'
    union
    select o.assigned_user_id from public.shift_overrides o
     where o.status in ('scheduled', 'swapped') and o.starts_at > now() and o.starts_at <= now() + p_horizon
    union
    select a.user_id from public.extra_assignments a join public.extra_shifts e on e.id = a.extra_id
     where a.status = 'accepted' and e.status <> 'cancelled' and e.starts_at > now() and e.starts_at <= now() + p_horizon
  loop
    select * into v_pref from public.notification_prefs np where np.user_id = v_u;
    if not found then
      v_pref.quiet_start := '22:00';
      v_pref.quiet_end := '07:00';
      v_pref.day_shift_reminder := 'eve_20h';
      v_pref.night_shift_reminder := 'same_day_15h';
      v_pref.post_night_silence := true;
    end if;
    select coalesce(p.timezone, 'America/Sao_Paulo') into v_tz from public.profiles p where p.id = v_u;
    v_tz := coalesce(v_tz, 'America/Sao_Paulo');

    return query
      with mine as materialized (
        select s.* from public.notif_user_shifts(v_u, now() - interval '3 days', now() + p_horizon + interval '3 days') s
      ),
      calc as (
        select m.*, public.notif_reminder_at(
                 m.starts_at, m.period, v_pref.day_shift_reminder, v_pref.night_shift_reminder, v_pref.quiet_start,
                 v_pref.quiet_end, v_pref.post_night_silence,
                 (select coalesce(array_agg(o.ends_at), '{}') from mine o where o.period = 'night' and o.shift_id <> m.shift_id),
                 now(), v_tz) as remind_at
          from mine m
         where m.starts_at > now() and m.starts_at <= now() + p_horizon
      )
      select v_u, c.shift_id, c.group_id, c.starts_at, c.remind_at,
             (case when c.is_extra then 'Plantão extra ' else 'Plantão ' end
                || case c.period when 'day' then 'diurno' else 'noturno' end || ' · ' || public.notif_day(c.starts_at, c.tz))::text,
             (public.notif_hour(c.starts_at, c.tz) || '–' || public.notif_hour(c.ends_at, c.tz) || ' · '
                || public.notif_group_name(c.group_id))::text,
             ('/plantao/' || c.shift_id)::text
        from calc c
       where c.remind_at is not null;
  end loop;
end;
$$;

-- Cria/atualiza os lembretes dos próximos dias e remove os obsoletos (plantão trocado, ausente, folga, extra cancelado,
-- lembrete desligado). Reexecutar não duplica: a chave é `reminder:<id do plantão>` por pessoa. Lembrete já despachado
-- ou já vencido não é tocado. Devolve quantos foram criados ou reagendados. Só o cron (dono do banco) executa.
create or replace function public.generate_shift_reminders(p_horizon interval default interval '3 days')
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n integer;
begin
  drop table if exists pg_temp.notif_wanted;
  create temp table notif_wanted on commit drop as select * from public.reminder_candidates(p_horizon);

  insert into public.notifications (user_id, group_id, type, title, body, link, send_at, event_at, dedupe_key)
  select w.user_id, w.group_id, 'shift_reminder', w.title, w.body, w.link, w.send_at, w.starts_at,
         'reminder:' || w.shift_id
    from pg_temp.notif_wanted w
  on conflict (user_id, dedupe_key) do update
    set send_at = excluded.send_at, title = excluded.title, body = excluded.body, link = excluded.link,
        group_id = excluded.group_id, event_at = excluded.event_at
    where public.notifications.sent_at is null and public.notifications.send_at > now()
      and (public.notifications.send_at, public.notifications.title, public.notifications.body)
          is distinct from (excluded.send_at, excluded.title, excluded.body);
  get diagnostics v_n = row_count;

  delete from public.notifications n
   where n.type = 'shift_reminder' and n.sent_at is null
     and n.event_at > now() and n.event_at <= now() + p_horizon
     and not exists (
       select 1 from pg_temp.notif_wanted w
        where w.user_id = n.user_id and 'reminder:' || w.shift_id = n.dedupe_key
     );
  return v_n;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Despacho do push (Edge Function `dispatch-notifications`, com a chave de serviço)
-- ---------------------------------------------------------------------------------------------

-- Reivindica as notificações vencidas e ainda não despachadas (marca `sent_at` já, para duas execuções simultâneas
-- não enviarem duas vezes) e devolve uma linha por inscrição de push da pessoa. Quem não tem inscrição só ganha o
-- `sent_at` (o aviso continua no app). Se o envio falhar depois, o aviso se perde só no push, nunca é duplicado.
create or replace function public.claim_due_notifications(p_limit int default 200)
returns table (
  notification_id uuid, title text, body text, link text, urgent boolean, endpoint text, p256dh text, auth text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
    with due as (
      select n.id from public.notifications n
       where n.sent_at is null and n.send_at <= now()
       order by n.send_at
       limit greatest(1, least(coalesce(p_limit, 200), 500))
       for update skip locked
    ),
    claimed as (
      update public.notifications n set sent_at = now()
        from due where n.id = due.id
      returning n.id, n.user_id, n.title, n.body, n.link, n.urgent
    )
    select c.id, c.title, c.body, c.link, c.urgent, s.endpoint, s.p256dh, s.auth
      from claimed c
      join public.push_subscriptions s on s.user_id = c.user_id;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Privilégios: nada disto é do app (o app só lê notifications e usa as RPCs da migration anterior)
-- ---------------------------------------------------------------------------------------------

revoke execute on function public.notif_user_name(uuid) from public, anon, authenticated;
revoke execute on function public.notif_group_name(uuid) from public, anon, authenticated;
revoke execute on function public.notif_hour(timestamptz, text) from public, anon, authenticated;
revoke execute on function public.notif_day(timestamptz, text) from public, anon, authenticated;
revoke execute on function public.notif_user_shifts(uuid, timestamptz, timestamptz) from public, anon, authenticated;
revoke execute on function public.notify_user(uuid, uuid, text, text, text, text, timestamptz, text)
  from public, anon, authenticated;
revoke execute on function public.notify_managers(uuid, uuid, text, text, text, text, timestamptz)
  from public, anon, authenticated;
revoke execute on function public.notif_extra_label(public.extra_shifts) from public, anon, authenticated;
revoke execute on function public.reminder_candidates(interval) from public, anon, authenticated;
revoke execute on function public.generate_shift_reminders(interval) from public, anon, authenticated;
revoke execute on function public.claim_due_notifications(int) from public, anon, authenticated;
revoke execute on function public.trg_notify_pattern_request() from public, anon, authenticated;
revoke execute on function public.trg_notify_swap() from public, anon, authenticated;
revoke execute on function public.trg_notify_leave() from public, anon, authenticated;
revoke execute on function public.trg_notify_absence() from public, anon, authenticated;
revoke execute on function public.trg_notify_extra_invite() from public, anon, authenticated;
revoke execute on function public.trg_notify_extra_status() from public, anon, authenticated;
revoke execute on function public.trg_notify_extra_offer() from public, anon, authenticated;
