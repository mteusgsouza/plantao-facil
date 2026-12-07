-- Fase 9: Google Agenda (V-05, A-18). Mão dupla, integração opcional ligada pelo usuário:
--   * exporta os plantões ATUAIS para a agenda secundária "Plantões" (escopo calendar.app.created);
--   * importa os eventos da agenda principal (escopo calendar.events.readonly) para `personal_events` (V-01, V-04).
-- O refresh token do Google NUNCA fica numa tabela legível pelo app: vai para o Supabase Vault (cifrado) por função
-- security definer e só a Edge Function `google-sync` (service_role) o lê. Escrita só por RPC security definer
-- (`search_path ''`, sem execute para anon). Erros em pt-BR (P0001).

-- ---------------------------------------------------------------------------------------------
-- Eventos importados em personal_events: origem e id externo
-- ---------------------------------------------------------------------------------------------

alter table public.personal_events
  add column if not exists external_id text check (char_length(external_id) between 1 and 1024),
  add column if not exists external_updated_at timestamptz;

-- Um evento do Google vira uma única linha por usuário (`on conflict (user_id, external_id)` na importação). Índice
-- único comum (não parcial): o PostgREST não consegue expressar o predicado; `null` não conflita (compromissos manuais).
create unique index if not exists personal_events_external_idx on public.personal_events (user_id, external_id);

alter table public.personal_events drop constraint if exists personal_events_source_external;
alter table public.personal_events
  add constraint personal_events_source_external check ((source = 'google') = (external_id is not null));

-- Evento importado é só leitura no app (decisão A-18): o app edita e apaga apenas os `manual`; quem mexe nos
-- importados é o servidor (sincronização) ou o desligamento da integração.
drop policy if exists "personal_events: editar os meus" on public.personal_events;
create policy "personal_events: editar os meus" on public.personal_events
  for update to authenticated
  using (user_id = (select auth.uid()) and source = 'manual')
  with check (user_id = (select auth.uid()) and source = 'manual');

drop policy if exists "personal_events: apagar os meus" on public.personal_events;
create policy "personal_events: apagar os meus" on public.personal_events
  for delete to authenticated
  using (user_id = (select auth.uid()) and source = 'manual');

-- ---------------------------------------------------------------------------------------------
-- google_integrations: uma linha por pessoa que ligou a integração (sem o token)
-- ---------------------------------------------------------------------------------------------

create table if not exists public.google_integrations (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  status text not null default 'connected' check (status in ('connected', 'disconnected', 'error')),
  -- id da agenda secundária "Plantões" no Google (criada pelo app). Fica após desligar sem apagar a agenda, para
  -- religar sem duplicá-la.
  calendar_id text,
  export_enabled boolean not null default true,
  import_enabled boolean not null default true,
  -- Escopos que o Google de fato concedeu (a pessoa pode desmarcar um deles na tela de consentimento).
  granted_scopes text[] not null default '{}',
  last_sync_at timestamptz,
  last_error text check (char_length(last_error) <= 200),
  -- Quando a próxima sincronização vence (o cron reivindica `next_sync_at <= now()`; triggers de escala o põem em now()).
  next_sync_at timestamptz not null default now(),
  -- Referência do segredo no Vault. O app não lê esta coluna nem `next_sync_at`.
  vault_secret_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.google_integrations is
  'Integração com o Google Agenda (V-05, A-18). O refresh token fica no Vault (vault_secret_id), nunca em coluna legível.';

drop trigger if exists google_integrations_touch_updated_at on public.google_integrations;
create trigger google_integrations_touch_updated_at
  before update on public.google_integrations
  for each row execute function public.touch_updated_at();

alter table public.google_integrations enable row level security;
alter table public.google_integrations force row level security;

revoke all on public.google_integrations from anon, authenticated;
-- Só o que a tela precisa; `vault_secret_id`, `calendar_id` e `next_sync_at` ficam fora. Sem escrita direta.
grant select (user_id, status, export_enabled, import_enabled, granted_scopes, last_sync_at, last_error, updated_at)
  on public.google_integrations to authenticated;
grant all on public.google_integrations to service_role;

drop policy if exists "google_integrations: ler a minha" on public.google_integrations;
create policy "google_integrations: ler a minha" on public.google_integrations
  for select to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- google_event_links: plantão ↔ evento no Google (só servidor)
-- ---------------------------------------------------------------------------------------------

create table if not exists public.google_event_links (
  user_id uuid not null references public.profiles (id) on delete cascade,
  shift_id text not null,
  google_event_id text not null,
  -- Hash do conteúdo enviado: só atualiza o evento quando muda.
  content_hash text not null,
  ends_at timestamptz not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, shift_id)
);

create index if not exists google_event_links_ends_idx on public.google_event_links (user_id, ends_at);

comment on table public.google_event_links is
  'Mapa plantão → evento do Google (A-18). Só a Edge Function (service_role) lê e grava: nenhuma policy para o app.';

alter table public.google_event_links enable row level security;
alter table public.google_event_links force row level security;
revoke all on public.google_event_links from anon, authenticated;
grant all on public.google_event_links to service_role;

-- ---------------------------------------------------------------------------------------------
-- Apagar o segredo do Vault junto com a linha (ex.: conta excluída)
-- ---------------------------------------------------------------------------------------------

create or replace function public.trg_google_delete_secret()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.vault_secret_id is not null then
    delete from vault.secrets where id = old.vault_secret_id;
  end if;
  return old;
end;
$$;

drop trigger if exists google_integrations_delete_secret on public.google_integrations;
create trigger google_integrations_delete_secret
  before delete on public.google_integrations
  for each row execute function public.trg_google_delete_secret();

-- ---------------------------------------------------------------------------------------------
-- RPCs do app (authenticated)
-- ---------------------------------------------------------------------------------------------

-- Guarda o refresh token (cifrado, no Vault) e liga a integração. Chamada pelo servidor do app (rota
-- /auth/callback) logo depois do consentimento; o token nunca passa pelo navegador.
create or replace function public.save_google_connection(p_refresh_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_secret uuid;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  if p_refresh_token is null or char_length(btrim(p_refresh_token)) < 10 then
    raise exception 'O Google não enviou a autorização. Tente conectar de novo.' using errcode = 'P0001';
  end if;

  select gi.vault_secret_id into v_secret from public.google_integrations gi where gi.user_id = v_uid;
  if v_secret is not null and exists (select 1 from vault.secrets s where s.id = v_secret) then
    perform vault.update_secret(v_secret, p_refresh_token);
  else
    delete from vault.secrets s where s.name = 'google_refresh_token:' || v_uid::text;
    v_secret := vault.create_secret(p_refresh_token, 'google_refresh_token:' || v_uid::text, 'Meu Plantão: Google Agenda');
  end if;

  insert into public.google_integrations (user_id, status, vault_secret_id, next_sync_at)
  values (v_uid, 'connected', v_secret, now())
  on conflict (user_id) do update
    set status = 'connected', vault_secret_id = excluded.vault_secret_id, last_error = null, next_sync_at = now();
end;
$$;

-- Liga/desliga cada direção. Desligar a importação apaga já os eventos importados; desligar a exportação faz a
-- próxima sincronização tirar os plantões da agenda "Plantões".
create or replace function public.set_google_options(p_export boolean, p_import boolean)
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
  if p_export is null or p_import is null then
    raise exception 'Opções inválidas.' using errcode = 'P0001';
  end if;
  update public.google_integrations gi
     set export_enabled = p_export, import_enabled = p_import, next_sync_at = now()
   where gi.user_id = v_uid and gi.status = 'connected';
  if not found then
    raise exception 'O Google Agenda não está conectado.' using errcode = 'P0001';
  end if;
  if not p_import then
    delete from public.personal_events pe where pe.user_id = v_uid and pe.source = 'google';
  end if;
end;
$$;

-- Desliga a integração: apaga o token e os eventos importados (sem falar com o Google). O fluxo normal passa pela Edge
-- Function, que antes revoga o acesso e, se a pessoa pediu, apaga a agenda "Plantões"; esta RPC é o caminho garantido.
create or replace function public.disconnect_google()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  perform public.google_purge(auth.uid(), false, null);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Internas (só service_role / triggers): token, fila de sincronização, plantões do usuário
-- ---------------------------------------------------------------------------------------------

-- Apaga o token (Vault) e os eventos importados e marca como desconectada. `p_forget_calendar` esquece também a agenda
-- "Plantões" e os vínculos (quando a Edge Function já a apagou no Google). `p_reason` = aviso mostrado na tela.
create or replace function public.google_purge(p_user uuid, p_forget_calendar boolean default false, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret uuid;
begin
  select gi.vault_secret_id into v_secret from public.google_integrations gi where gi.user_id = p_user;
  delete from public.personal_events pe where pe.user_id = p_user and pe.source = 'google';
  if p_forget_calendar then
    delete from public.google_event_links l where l.user_id = p_user;
  end if;
  if v_secret is not null then
    delete from vault.secrets s where s.id = v_secret;
  end if;
  update public.google_integrations gi
     set status = 'disconnected', vault_secret_id = null, last_error = left(p_reason, 200),
         calendar_id = case when p_forget_calendar then null else gi.calendar_id end,
         granted_scopes = '{}', next_sync_at = now()
   where gi.user_id = p_user;
end;
$$;

create or replace function public.google_get_refresh_token(p_user uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select ds.decrypted_secret
    from public.google_integrations gi
    join vault.decrypted_secrets ds on ds.id = gi.vault_secret_id
   where gi.user_id = p_user and gi.status = 'connected';
$$;

-- Reivindica quem deve sincronizar agora e já agenda a próxima rodada em 15 min (a falha de uma tentativa não vira
-- laço a cada minuto; uma mudança de escala volta `next_sync_at` para agora).
create or replace function public.google_claim_due(p_limit int default 50)
returns table (user_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
    with due as (
      select gi.user_id from public.google_integrations gi
       where gi.status = 'connected' and gi.next_sync_at <= now()
       order by gi.next_sync_at
       limit greatest(1, least(coalesce(p_limit, 50), 200))
       for update skip locked
    )
    update public.google_integrations gi set next_sync_at = now() + interval '15 minutes'
      from due where gi.user_id = due.user_id
    returning gi.user_id;
end;
$$;

-- Plantões ATUAIS da pessoa que tocam [p_from, p_to) (regras + trocas + extras aceitos; ausente, folga e cancelado
-- ficam de fora: é `notif_user_shifts`), com grupo, fuso e o horário do lembrete (N-01, N-02) já ajustado ao silêncio.
create or replace function public.google_sync_shifts(p_user uuid, p_from timestamptz, p_to timestamptz)
returns table (
  shift_id text, group_id uuid, group_name text, period text, starts_at timestamptz, ends_at timestamptz, tz text,
  is_extra boolean, remind_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_pref public.notification_prefs;
  v_tz text;
begin
  select * into v_pref from public.notification_prefs np where np.user_id = p_user;
  if not found then
    v_pref.quiet_start := '22:00';
    v_pref.quiet_end := '07:00';
    v_pref.day_shift_reminder := 'eve_20h';
    v_pref.night_shift_reminder := 'same_day_15h';
    v_pref.post_night_silence := true;
  end if;
  select p.timezone into v_tz from public.profiles p where p.id = p_user;
  v_tz := coalesce(v_tz, 'America/Sao_Paulo');

  return query
    with mine as materialized (
      select s.* from public.notif_user_shifts(p_user, p_from - interval '3 days', p_to + interval '3 days') s
    )
    select m.shift_id, m.group_id, g.name::text, m.period, m.starts_at, m.ends_at, m.tz, m.is_extra,
           public.notif_reminder_at(
             m.starts_at, m.period, v_pref.day_shift_reminder, v_pref.night_shift_reminder, v_pref.quiet_start,
             v_pref.quiet_end, v_pref.post_night_silence,
             (select coalesce(array_agg(o.ends_at), '{}') from mine o where o.period = 'night' and o.shift_id <> m.shift_id),
             null, v_tz)
      from mine m
      join public.groups g on g.id = m.group_id
     where m.starts_at < p_to and m.ends_at > p_from
     order by m.starts_at, m.shift_id;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Usuários "sujos": mudança de escala, troca, falta, folga, extra ou lembrete marca a sincronização para agora
-- ---------------------------------------------------------------------------------------------

create or replace function public.google_mark_dirty(p_user uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.google_integrations gi set next_sync_at = now()
   where gi.user_id = p_user and gi.status = 'connected' and gi.next_sync_at > now();
$$;

-- Argumentos do trigger = colunas uuid que apontam para as pessoas afetadas (linha antiga e nova).
create or replace function public.trg_google_dirty()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_col text;
begin
  foreach v_col in array tg_argv loop
    if tg_op <> 'DELETE' then
      perform public.google_mark_dirty((to_jsonb(new) ->> v_col)::uuid);
    end if;
    if tg_op <> 'INSERT' then
      perform public.google_mark_dirty((to_jsonb(old) ->> v_col)::uuid);
    end if;
  end loop;
  return null;
end;
$$;

-- Extra cancelado/preenchido ou com horário mudado: afeta quem aceitou.
create or replace function public.trg_google_dirty_extra()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
begin
  for v_user in select a.user_id from public.extra_assignments a where a.extra_id = new.id and a.status = 'accepted' loop
    perform public.google_mark_dirty(v_user);
  end loop;
  return null;
end;
$$;

drop trigger if exists google_dirty_patterns on public.schedule_patterns;
create trigger google_dirty_patterns
  after insert or update or delete on public.schedule_patterns
  for each row execute function public.trg_google_dirty('user_id');

drop trigger if exists google_dirty_overrides on public.shift_overrides;
create trigger google_dirty_overrides
  after insert or update or delete on public.shift_overrides
  for each row execute function public.trg_google_dirty('assigned_user_id', 'original_user_id');

drop trigger if exists google_dirty_assignments on public.extra_assignments;
create trigger google_dirty_assignments
  after insert or update or delete on public.extra_assignments
  for each row execute function public.trg_google_dirty('user_id');

drop trigger if exists google_dirty_extras on public.extra_shifts;
create trigger google_dirty_extras
  after update of status, starts_at, ends_at on public.extra_shifts
  for each row execute function public.trg_google_dirty_extra();

drop trigger if exists google_dirty_prefs on public.notification_prefs;
create trigger google_dirty_prefs
  after insert or update or delete on public.notification_prefs
  for each row execute function public.trg_google_dirty('user_id');

-- ---------------------------------------------------------------------------------------------
-- Privilégios das funções
-- ---------------------------------------------------------------------------------------------

revoke execute on function public.save_google_connection(text) from public, anon;
revoke execute on function public.set_google_options(boolean, boolean) from public, anon;
revoke execute on function public.disconnect_google() from public, anon;
grant execute on function public.save_google_connection(text) to authenticated;
grant execute on function public.set_google_options(boolean, boolean) to authenticated;
grant execute on function public.disconnect_google() to authenticated;

revoke execute on function public.trg_google_delete_secret() from public, anon, authenticated;
revoke execute on function public.google_purge(uuid, boolean, text) from public, anon, authenticated;
revoke execute on function public.google_get_refresh_token(uuid) from public, anon, authenticated;
revoke execute on function public.google_claim_due(int) from public, anon, authenticated;
revoke execute on function public.google_sync_shifts(uuid, timestamptz, timestamptz) from public, anon, authenticated;
revoke execute on function public.google_mark_dirty(uuid) from public, anon, authenticated;
revoke execute on function public.trg_google_dirty() from public, anon, authenticated;
revoke execute on function public.trg_google_dirty_extra() from public, anon, authenticated;

grant execute on function public.google_purge(uuid, boolean, text) to service_role;
grant execute on function public.google_get_refresh_token(uuid) to service_role;
grant execute on function public.google_claim_due(int) to service_role;
grant execute on function public.google_sync_shifts(uuid, timestamptz, timestamptz) to service_role;
