-- Google Agenda passa a ser SÓ LEITURA (V-05, A-18): o app importa os eventos da agenda principal e não escreve nada
-- no Google. Plantões vivem só no app (fonte única); exportá-los criava uma segunda agenda para manter atualizada
-- sem necessidade e os avisos já vêm do próprio app. Escopo único: calendar.events.readonly.
--
-- Decisão sobre `import_enabled`: some junto com `export_enabled`. Integração conectada = importando; não há mais
-- opções (desligar a importação é desconectar). Quem tinha a importação desligada (exportava só) é desconectado aqui.
-- A sincronização depende só do relógio (`next_sync_at`: 15 min, ou "Sincronizar agora"): as triggers que marcavam o
-- usuário como "sujo" a cada mudança de escala saem.
--
-- Agendas "Plantões" que já foram criadas no Google ficam como estão (sem o escopo antigo o app não consegue apagar):
-- a pessoa pode apagá-las no próprio Google Agenda.

-- ---------------------------------------------------------------------------------------------
-- 1. Triggers e funções de "sujo" (escala → fila de sincronização)
-- ---------------------------------------------------------------------------------------------
drop trigger if exists google_dirty_patterns on public.schedule_patterns;
drop trigger if exists google_dirty_overrides on public.shift_overrides;
drop trigger if exists google_dirty_assignments on public.extra_assignments;
drop trigger if exists google_dirty_extras on public.extra_shifts;
drop trigger if exists google_dirty_prefs on public.notification_prefs;
drop function if exists public.trg_google_dirty_extra();
drop function if exists public.trg_google_dirty();
drop function if exists public.google_mark_dirty(uuid);

-- ---------------------------------------------------------------------------------------------
-- 2. Exportação: plantões do usuário para o Google, opções e vínculos
-- ---------------------------------------------------------------------------------------------
drop function if exists public.google_sync_shifts(uuid, timestamptz, timestamptz);
drop function if exists public.set_google_options(boolean, boolean);
drop table if exists public.google_event_links;

-- ---------------------------------------------------------------------------------------------
-- 3. google_integrations: sem agenda "Plantões" nem opções; escopo antigo some dos concedidos
-- ---------------------------------------------------------------------------------------------

-- Quem tinha a importação desligada vira desconectado (o token sai do Vault); o resto segue conectado.
delete from vault.secrets s
 where s.id in (select gi.vault_secret_id from public.google_integrations gi
                 where gi.status = 'connected' and not gi.import_enabled and gi.vault_secret_id is not null);
update public.google_integrations
   set status = 'disconnected', vault_secret_id = null, granted_scopes = '{}',
       last_error = 'O Google Agenda agora só importa seus eventos. Conecte de novo se quiser trazê-los.'
 where status = 'connected' and not import_enabled;

update public.google_integrations
   set granted_scopes = array_remove(granted_scopes, 'https://www.googleapis.com/auth/calendar.app.created');

alter table public.google_integrations
  drop column if exists calendar_id,
  drop column if exists export_enabled,
  drop column if exists import_enabled;

-- Só o que a tela precisa; `vault_secret_id`, `next_sync_at` e `sync_lock_until` ficam fora. Sem escrita direta.
revoke all on public.google_integrations from anon, authenticated;
grant select (user_id, status, granted_scopes, last_sync_at, last_error, updated_at)
  on public.google_integrations to authenticated;
grant all on public.google_integrations to service_role;

comment on table public.google_integrations is
  'Integração com o Google Agenda, só leitura (V-05, A-18). O refresh token fica no Vault (vault_secret_id), nunca em coluna legível.';

-- ---------------------------------------------------------------------------------------------
-- 4. Limpeza: `google_purge` perde `p_forget_calendar` (não há agenda nem vínculos para esquecer)
-- ---------------------------------------------------------------------------------------------

create or replace function public.google_purge(p_user uuid, p_reason text default null)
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
  if v_secret is not null then
    delete from vault.secrets s where s.id = v_secret;
  end if;
  update public.google_integrations gi
     set status = 'disconnected', vault_secret_id = null, last_error = left(p_reason, 200),
         granted_scopes = '{}', next_sync_at = now()
   where gi.user_id = p_user;
end;
$$;

-- Desliga a integração: apaga o token e os eventos importados (sem falar com o Google). O fluxo normal passa pela Edge
-- Function, que antes revoga o acesso no Google; esta RPC é o caminho garantido.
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
  perform public.google_purge(auth.uid(), null);
end;
$$;

drop function if exists public.google_purge(uuid, boolean, text);

-- ---------------------------------------------------------------------------------------------
-- 5. Privilégios
-- ---------------------------------------------------------------------------------------------
revoke execute on function public.google_purge(uuid, text) from public, anon, authenticated;
grant execute on function public.google_purge(uuid, text) to service_role;
revoke execute on function public.disconnect_google() from public, anon;
grant execute on function public.disconnect_google() to authenticated;
