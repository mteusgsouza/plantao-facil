-- Fase 8 · parte 1: notificações no banco (tabela, preferências, inscrições push) e o cálculo de `send_at` em SQL.
-- Regras: N-01..N-07, V-03, V-06, A-17. Esta migration NÃO agenda nada (pg_cron/pg_net dependem de URL e segredo de
-- produção; o SQL do agendamento fica em supabase/cron/, fora das migrations automáticas).
--
-- Quem cria as notificações: o SERVIDOR, na mesma transação do evento, por triggers (migration seguinte). Ninguém
-- grava em `notifications` pelo app; o app só LÊ as suas já vencidas (`send_at <= now()`) e marca como lidas por RPC.
-- Preferências (`notification_prefs`) ficam no banco porque o servidor precisa delas para calcular o `send_at`.

-- ---------------------------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------------------------

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  group_id uuid references public.groups (id) on delete cascade,
  type text not null check (type in (
    'shift_reminder', 'swap_request', 'swap_response', 'extra_invite', 'extra_response', 'absence',
    'leave_request', 'leave_decision', 'extra_offer', 'extra_offer_decision', 'pattern_request', 'pattern_decision'
  )),
  title text not null check (char_length(title) between 1 and 120),
  body text not null default '' check (char_length(body) <= 300),
  -- Caminho interno do app (ex.: /pedidos?tab=trocas); nunca uma URL externa.
  link text check (link is null or (link ~ '^/[^/]' and char_length(link) <= 200)),
  -- Quando o aviso passa a valer (silêncio e pós-noturno já aplicados, N-03..N-05).
  send_at timestamptz not null default now(),
  -- Quando o push saiu (Edge Function `dispatch-notifications`). Vazio = ainda não despachado.
  sent_at timestamptz,
  read_at timestamptz,
  urgent boolean not null default false,
  -- Quando o plantão (ou o turno) a que o aviso se refere começa; os lembretes usam para saber o que está obsoleto.
  event_at timestamptz,
  -- Evita duplicar (ex.: `reminder:<id do plantão>`); único por pessoa.
  dedupe_key text check (dedupe_key is null or char_length(dedupe_key) <= 200),
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);

create index if not exists notifications_user_send_idx on public.notifications (user_id, send_at desc);
create index if not exists notifications_due_idx on public.notifications (send_at) where sent_at is null;
create index if not exists notifications_reminder_idx on public.notifications (event_at)
  where type = 'shift_reminder' and sent_at is null;

comment on table public.notifications is
  'Avisos de cada pessoa (N-01..N-07). Criados no servidor; a pessoa lê só os seus já vencidos e marca como lidos por RPC.';

-- Preferências de aviso por pessoa (o servidor calcula `send_at` com elas). Sem linha = padrão do app.
create table if not exists public.notification_prefs (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  quiet_start time not null default '22:00',
  quiet_end time not null default '07:00',
  day_shift_reminder text not null default 'eve_20h'
    check (day_shift_reminder in ('eve_20h', 'eve_21h', 'same_day_05h', 'off')),
  night_shift_reminder text not null default 'same_day_15h'
    check (night_shift_reminder in ('same_day_15h', 'same_day_12h', 'same_day_17h', 'off')),
  allow_urgent boolean not null default true,
  post_night_silence boolean not null default true,
  updated_at timestamptz not null default now()
);

comment on table public.notification_prefs is
  'Preferências de notificação (N-01..N-05). Só o dono lê; grava pela RPC set_notification_prefs.';

create trigger notification_prefs_touch_updated_at
  before update on public.notification_prefs
  for each row execute function public.touch_updated_at();

-- Inscrições de Web Push (uma por navegador/aparelho). O endpoint é o endereço do serviço de push do navegador.
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) between 10 and 1000 and endpoint like 'https://%'),
  p256dh text not null check (char_length(p256dh) between 10 and 200),
  auth text not null check (char_length(auth) between 10 and 100),
  user_agent text check (user_agent is null or char_length(user_agent) <= 300),
  created_at timestamptz not null default now()
);

create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

comment on table public.push_subscriptions is
  'Inscrições de Web Push do navegador (endpoint e chaves públicas). Só o dono lê; grava pelas RPCs.';

-- ---------------------------------------------------------------------------------------------
-- RLS e privilégios
-- ---------------------------------------------------------------------------------------------

alter table public.notifications enable row level security;
alter table public.notification_prefs enable row level security;
alter table public.push_subscriptions enable row level security;

revoke all on public.notifications from anon, authenticated;
revoke all on public.notification_prefs from anon, authenticated;
revoke all on public.push_subscriptions from anon, authenticated;
grant select (id, group_id, type, title, body, link, send_at, read_at, urgent, created_at)
  on public.notifications to authenticated;
grant select on public.notification_prefs to authenticated;
-- As chaves da inscrição (p256dh/auth) nunca voltam ao navegador depois de gravadas.
grant select (id, user_id, endpoint, user_agent, created_at) on public.push_subscriptions to authenticated;

drop policy if exists "notifications: ler as minhas já vencidas" on public.notifications;
create policy "notifications: ler as minhas já vencidas" on public.notifications
  for select to authenticated
  using (user_id = (select auth.uid()) and send_at <= now());

drop policy if exists "notification_prefs: ler as minhas" on public.notification_prefs;
create policy "notification_prefs: ler as minhas" on public.notification_prefs
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "push_subscriptions: ler as minhas" on public.push_subscriptions;
create policy "push_subscriptions: ler as minhas" on public.push_subscriptions
  for select to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- Cálculo de `send_at` (porte de src/lib/notifications/computeSendAt.ts: a fonte de verdade é o Vitest)
-- ---------------------------------------------------------------------------------------------
-- As funções puras recebem tudo por argumento (preferências, fim dos plantões noturnos), para os testes pgTAP
-- espelharem os casos do Vitest sem montar escalas.

-- Janelas de silêncio que podem tocar o dia local de `p_around`: sono (dia anterior, o dia e o seguinte) e, para cada
-- fim de plantão noturno, o silêncio pós-noturno (07:00–14:00 do dia em que o noturno terminou). `ord` mantém a ordem
-- do código TS (sono primeiro), porque a primeira janela que contém o horário é a que vale.
create or replace function public.notif_windows(
  p_around timestamptz, p_quiet_start time, p_quiet_end time, p_post_night boolean, p_night_ends timestamptz[],
  p_tz text
)
returns table (ord int, kind text, w_start timestamptz, w_end timestamptz)
language plpgsql
stable
set search_path = ''
as $$
declare
  v_day date := (p_around at time zone p_tz)::date;
  v_off int;
  v_n int := 0;
  v_e timestamptz;
  v_ed date;
begin
  if p_quiet_start <> p_quiet_end then
    for v_off in -1..1 loop
      v_n := v_n + 1;
      ord := v_n;
      kind := 'sleep';
      w_start := ((v_day + v_off) + p_quiet_start) at time zone p_tz;
      w_end := ((v_day + v_off + case when p_quiet_start > p_quiet_end then 1 else 0 end) + p_quiet_end) at time zone p_tz;
      return next;
    end loop;
  end if;
  if p_post_night then
    foreach v_e in array coalesce(p_night_ends, '{}'::timestamptz[]) loop
      v_n := v_n + 1;
      v_ed := (v_e at time zone p_tz)::date;
      ord := v_n;
      kind := 'postNight';
      w_start := (v_ed + time '07:00') at time zone p_tz;
      w_end := (v_ed + time '14:00') at time zone p_tz;
      return next;
    end loop;
  end if;
end;
$$;

-- Quando entregar um aviso de evento (troca, extra, falta...). Imediato; se `p_created` cair em silêncio, adia para o
-- fim da janela, exceto urgente com `p_allow_urgent` (computeEventSendAt).
create or replace function public.notif_event_send_at(
  p_created timestamptz, p_quiet_start time, p_quiet_end time, p_post_night boolean, p_night_ends timestamptz[],
  p_urgent boolean, p_allow_urgent boolean, p_tz text default 'America/Sao_Paulo'
)
returns timestamptz
language plpgsql
stable
set search_path = ''
as $$
declare
  v_t timestamptz := p_created;
  v_w record;
  v_i int;
begin
  if coalesce(p_urgent, false) and coalesce(p_allow_urgent, false) then
    return p_created;
  end if;
  for v_i in 1..6 loop
    select w.w_end into v_w
      from public.notif_windows(p_created, p_quiet_start, p_quiet_end, p_post_night, p_night_ends, p_tz) w
     where v_t > w.w_start and v_t < w.w_end
     order by w.ord
     limit 1;
    exit when not found;
    v_t := v_w.w_end;
  end loop;
  return v_t;
end;
$$;

-- Horário base do lembrete (N-01, N-02), antes do silêncio. Nulo = lembrete desligado.
create or replace function public.notif_reminder_base(
  p_starts timestamptz, p_period text, p_day_pref text, p_night_pref text, p_tz text
)
returns timestamptz
language plpgsql
stable
set search_path = ''
as $$
declare
  v_d date := (p_starts at time zone p_tz)::date;
begin
  if p_period = 'day' then
    return case p_day_pref
      when 'eve_20h' then ((v_d - 1) + time '20:00') at time zone p_tz
      when 'eve_21h' then ((v_d - 1) + time '21:00') at time zone p_tz
      when 'same_day_05h' then (v_d + time '05:00') at time zone p_tz
      else null
    end;
  end if;
  return case p_night_pref
    when 'same_day_12h' then (v_d + time '12:00') at time zone p_tz
    when 'same_day_15h' then (v_d + time '15:00') at time zone p_tz
    when 'same_day_17h' then (v_d + time '17:00') at time zone p_tz
    else null
  end;
end;
$$;

-- Quando avisar sobre um plantão (computeShiftReminder). Nulo = desligado, ou sem horário válido antes do plantão.
-- `p_night_ends` = fim dos OUTROS plantões noturnos da pessoa (o próprio plantão fica de fora).
create or replace function public.notif_reminder_at(
  p_starts timestamptz, p_period text, p_day_pref text, p_night_pref text, p_quiet_start time, p_quiet_end time,
  p_post_night boolean, p_night_ends timestamptz[], p_now timestamptz default null, p_tz text default 'America/Sao_Paulo'
)
returns timestamptz
language plpgsql
stable
set search_path = ''
as $$
declare
  v_base timestamptz := public.notif_reminder_base(p_starts, p_period, p_day_pref, p_night_pref, p_tz);
  v_t timestamptz;
  v_w record;
  v_i int;
begin
  if v_base is null then
    return null;
  end if;
  v_t := v_base;
  for v_i in 1..6 loop
    select w.kind, w.w_start, w.w_end into v_w
      from public.notif_windows(v_base, p_quiet_start, p_quiet_end, p_post_night, p_night_ends, p_tz) w
     where v_t > w.w_start and v_t < w.w_end
     order by w.ord
     limit 1;
    exit when not found;
    -- Pós-noturno: vai para o fim da janela se ainda for antes do plantão; senão para o início dela.
    v_t := case when v_w.kind = 'postNight' and v_w.w_end < p_starts then v_w.w_end else v_w.w_start end;
  end loop;
  if p_now is not null and v_t < p_now then
    -- Não enviar no passado: tenta agora; se cair em silêncio, vai para o fim da janela.
    v_t := p_now;
    select w.w_end into v_w
      from public.notif_windows(v_base, p_quiet_start, p_quiet_end, p_post_night, p_night_ends, p_tz) w
     where v_t > w.w_start and v_t < w.w_end
     order by w.ord
     limit 1;
    if found then
      v_t := v_w.w_end;
    end if;
  end if;
  if v_t >= p_starts then
    return null;
  end if;
  return v_t;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- RPCs do app (security definer, search_path '', sem execute para anon)
-- ---------------------------------------------------------------------------------------------

-- Marca uma notificação (já vencida) da própria pessoa como lida.
create or replace function public.mark_notification_read(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  update public.notifications n set read_at = coalesce(n.read_at, now())
   where n.id = p_id and n.user_id = v_uid and n.send_at <= now();
end;
$$;

create or replace function public.mark_all_notifications_read()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  update public.notifications n set read_at = now()
   where n.user_id = v_uid and n.read_at is null and n.send_at <= now();
end;
$$;

-- "HH:mm" (ou "HH:mm:ss") → time, com erro em pt-BR.
create or replace function public.notif_parse_time(p_value text)
returns time
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_value is null or p_value !~ '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$' then
    raise exception 'Horário inválido. Use o formato 00:00.' using errcode = 'P0001';
  end if;
  return p_value::time;
end;
$$;

-- Grava as preferências de aviso da própria pessoa (cria a linha se faltar). Só as chaves enviadas mudam.
-- Chaves: quietStart, quietEnd, dayShiftReminder, nightShiftReminder, allowUrgent, postNightSilence.
create or replace function public.set_notification_prefs(p_prefs jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_cur public.notification_prefs;
  v_qs time;
  v_qe time;
  v_day text;
  v_night text;
  v_urgent boolean;
  v_post boolean;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  if p_prefs is null or jsonb_typeof(p_prefs) <> 'object' then
    raise exception 'Preferências inválidas.' using errcode = 'P0001';
  end if;

  select * into v_cur from public.notification_prefs np where np.user_id = v_uid;
  if not found then
    v_cur.quiet_start := '22:00';
    v_cur.quiet_end := '07:00';
    v_cur.day_shift_reminder := 'eve_20h';
    v_cur.night_shift_reminder := 'same_day_15h';
    v_cur.allow_urgent := true;
    v_cur.post_night_silence := true;
  end if;

  v_qs := case when p_prefs ? 'quietStart' then public.notif_parse_time(p_prefs ->> 'quietStart') else v_cur.quiet_start end;
  v_qe := case when p_prefs ? 'quietEnd' then public.notif_parse_time(p_prefs ->> 'quietEnd') else v_cur.quiet_end end;
  v_day := coalesce(p_prefs ->> 'dayShiftReminder', v_cur.day_shift_reminder);
  v_night := coalesce(p_prefs ->> 'nightShiftReminder', v_cur.night_shift_reminder);
  if v_day not in ('eve_20h', 'eve_21h', 'same_day_05h', 'off') then
    raise exception 'Lembrete do plantão diurno inválido.' using errcode = 'P0001';
  end if;
  if v_night not in ('same_day_15h', 'same_day_12h', 'same_day_17h', 'off') then
    raise exception 'Lembrete do plantão noturno inválido.' using errcode = 'P0001';
  end if;
  if (p_prefs ? 'allowUrgent' and jsonb_typeof(p_prefs -> 'allowUrgent') <> 'boolean')
     or (p_prefs ? 'postNightSilence' and jsonb_typeof(p_prefs -> 'postNightSilence') <> 'boolean') then
    raise exception 'Preferências inválidas.' using errcode = 'P0001';
  end if;
  v_urgent := coalesce((p_prefs ->> 'allowUrgent')::boolean, v_cur.allow_urgent);
  v_post := coalesce((p_prefs ->> 'postNightSilence')::boolean, v_cur.post_night_silence);

  insert into public.notification_prefs
    (user_id, quiet_start, quiet_end, day_shift_reminder, night_shift_reminder, allow_urgent, post_night_silence)
  values (v_uid, v_qs, v_qe, v_day, v_night, v_urgent, v_post)
  on conflict (user_id) do update
    set quiet_start = excluded.quiet_start, quiet_end = excluded.quiet_end,
        day_shift_reminder = excluded.day_shift_reminder, night_shift_reminder = excluded.night_shift_reminder,
        allow_urgent = excluded.allow_urgent, post_night_silence = excluded.post_night_silence;
end;
$$;

-- Guarda a inscrição de push deste navegador para a pessoa logada. O mesmo navegador usado por outra conta passa a
-- pertencer a quem entrou por último (o endpoint é único). No máximo 10 aparelhos por pessoa.
create or replace function public.save_push_subscription(
  p_endpoint text, p_p256dh text, p_auth text, p_user_agent text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  if p_endpoint is null or p_endpoint not like 'https://%' or char_length(p_endpoint) > 1000
     or p_p256dh is null or char_length(p_p256dh) not between 10 and 200
     or p_auth is null or char_length(p_auth) not between 10 and 100 then
    raise exception 'Inscrição de notificação inválida.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.push_subscriptions s where s.endpoint = p_endpoint and s.user_id = v_uid)
     and (select count(*) from public.push_subscriptions s where s.user_id = v_uid) >= 10 then
    raise exception 'Você já tem aparelhos demais com avisos ligados. Desligue algum antes.' using errcode = 'P0001';
  end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values (v_uid, p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
        user_agent = excluded.user_agent;
end;
$$;

-- Desliga o push deste navegador (só apaga a inscrição da própria pessoa).
create or replace function public.delete_push_subscription(p_endpoint text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  delete from public.push_subscriptions s where s.endpoint = p_endpoint and s.user_id = v_uid;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Privilégios das funções
-- ---------------------------------------------------------------------------------------------

revoke execute on function public.notif_windows(timestamptz, time, time, boolean, timestamptz[], text) from public, anon;
revoke execute on function public.notif_event_send_at(timestamptz, time, time, boolean, timestamptz[], boolean, boolean, text)
  from public, anon;
revoke execute on function public.notif_reminder_base(timestamptz, text, text, text, text) from public, anon;
revoke execute on function public.notif_reminder_at(timestamptz, text, text, text, time, time, boolean, timestamptz[], timestamptz, text)
  from public, anon;
revoke execute on function public.notif_parse_time(text) from public, anon;
revoke execute on function public.mark_notification_read(uuid) from public, anon;
revoke execute on function public.mark_all_notifications_read() from public, anon;
revoke execute on function public.set_notification_prefs(jsonb) from public, anon;
revoke execute on function public.save_push_subscription(text, text, text, text) from public, anon;
revoke execute on function public.delete_push_subscription(text) from public, anon;

grant execute on function public.mark_notification_read(uuid) to authenticated;
grant execute on function public.mark_all_notifications_read() to authenticated;
grant execute on function public.set_notification_prefs(jsonb) to authenticated;
grant execute on function public.save_push_subscription(text, text, text, text) to authenticated;
grant execute on function public.delete_push_subscription(text) to authenticated;
