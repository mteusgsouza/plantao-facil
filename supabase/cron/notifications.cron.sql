-- Agendamento das notificações (Fase 8). NÃO é uma migration: depende da URL do projeto e de um segredo de produção,
-- então NÃO roda sozinho em `db reset`/`db push`. O usuário roda UMA VEZ no SQL Editor do painel do Supabase
-- (Project › SQL Editor), depois de fazer o deploy da Edge Function e de definir os segredos (ver README ›
-- Notificações › Produção). Regras: N-06, A-17.
--
-- O que agenda:
--   1. `dispatch-notifications`  a cada minuto  → chama a Edge Function, que envia o push das notificações vencidas.
--   2. `shift-reminders`         a cada hora    → public.generate_shift_reminders(): cria/atualiza/remove os lembretes
--                                                  de plantão dos próximos 3 dias (idempotente).
--   3. `expire-swaps`            a cada minuto  → public.expire_swap_requests(): expira os pedidos de troca cujo
--                                                  plantão já começou (T-07); o aviso ao solicitante sai pelo trigger.
--
-- ANTES DE RODAR, troque os dois valores entre < >:
--   <URL_DO_PROJETO>  ex.: https://abcdefghijklmno.supabase.co   (Project Settings › API › Project URL)
--   <CRON_SECRET>     o MESMO valor que você passou em `npx supabase secrets set CRON_SECRET=...`
-- Não commite este arquivo com os valores preenchidos. Os dois ficam guardados no Vault do Supabase (criptografados),
-- não dentro do comando agendado.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Segredos no Vault, criados só se ainda não existem (o arquivo pode rodar de novo; para trocar um valor, use
-- vault.update_secret).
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

-- 1. Despacho do push, todo minuto. A função só responde ao cabeçalho x-cron-secret.
select cron.schedule(
  'dispatch-notifications',
  '* * * * *',
  $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'notifications_project_url')
           || '/functions/v1/dispatch-notifications',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'notifications_cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  )
  -- Só chama a função se houver notificação vencida (sem isso, uma chamada por minuto à toa).
  where exists (select 1 from public.notifications n where n.sent_at is null and n.send_at <= now());
  $job$
);

-- 2. Lembretes de plantão, no minuto 5 de cada hora.
select cron.schedule('shift-reminders', '5 * * * *', $job$ select public.generate_shift_reminders(); $job$);

-- 3. Pedidos de troca expirados, todo minuto.
select cron.schedule('expire-swaps', '* * * * *', $job$ select public.expire_swap_requests(); $job$);

-- Conferir:   select jobid, jobname, schedule, active from cron.job;
-- Histórico:  select * from cron.job_run_details order by start_time desc limit 20;
--             select id, status_code, error_msg from net._http_response order by created desc limit 20;
-- Desligar:   select cron.unschedule('dispatch-notifications');
--             select cron.unschedule('shift-reminders');
--             select cron.unschedule('expire-swaps');
