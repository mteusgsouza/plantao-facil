-- Agendamento da sincronização com o Google Agenda (Fase 9). NÃO é uma migration: depende da URL do projeto e de um
-- segredo de produção, então NÃO roda sozinho em `db reset`/`db push`. O usuário roda UMA VEZ no SQL Editor do painel
-- do Supabase (Project › SQL Editor), depois de fazer o deploy da Edge Function `google-sync` e de definir os
-- segredos (ver README › Google Agenda › Produção). Regras: V-05, A-18.
--
-- O que agenda:
--   `google-sync`  a cada minuto  → (só fica ativo enquanto houver agenda conectada, A-19, e só chama a função se
--                                   houver alguém vencido) chama a Edge Function, que sincroniza quem está "vencido": quem teve mudança de
--                                   escala, troca, falta, folga, extra ou lembrete (a trigger marca o usuário para
--                                   agora) e, no mínimo, a cada 15 min (para trazer os eventos novos do Google).
--                                   A função só responde ao cabeçalho x-cron-secret.
--
-- ANTES DE RODAR, troque os dois valores entre < > (só se você ainda NÃO rodou supabase/cron/notifications.cron.sql;
-- se já rodou, os dois segredos já estão no Vault e este arquivo os reaproveita, pode deixar os < > como estão):
--   <URL_DO_PROJETO>  ex.: https://abcdefghijklmno.supabase.co   (Project Settings › API › Project URL)
--   <CRON_SECRET>     o MESMO valor que você passou em `npx supabase secrets set CRON_SECRET=...`
-- Não commite este arquivo com os valores preenchidos. Os dois ficam no Vault do Supabase (criptografados), não
-- dentro do comando agendado.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Cria os segredos só se ainda não existem (os mesmos da notificação: um único CRON_SECRET para as duas funções).
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'notifications_project_url') then
    perform vault.create_secret('<URL_DO_PROJETO>', 'notifications_project_url');
  end if;
  if not exists (select 1 from vault.secrets where name = 'notifications_cron_secret') then
    perform vault.create_secret('<CRON_SECRET>', 'notifications_cron_secret');
  end if;
end
$$;

select cron.schedule(
  'google-sync',
  '* * * * *',
  $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'notifications_project_url')
           || '/functions/v1/google-sync',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'notifications_cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  )
  -- Só chama a função se alguém estiver vencido (sem isso, uma chamada por minuto à toa).
  where exists (
    select 1 from public.google_integrations gi
     where gi.status = 'connected' and gi.next_sync_at <= now()
       and (gi.sync_lock_until is null or gi.sync_lock_until <= now())
  );
  $job$
);

-- Deixa o job ativo só se houver agenda conectada (A-19; depois disso a trigger cuida sozinha).
select public.google_sync_cron_refresh();

-- Conferir:   select jobid, jobname, schedule, active from cron.job;
-- Histórico:  select * from cron.job_run_details order by start_time desc limit 20;
--             select id, status_code, error_msg from net._http_response order by created desc limit 20;
-- Desligar:   select cron.unschedule('google-sync');
