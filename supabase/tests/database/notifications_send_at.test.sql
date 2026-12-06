-- Fase 8: porte em SQL do cálculo de send_at. Espelha, caso a caso, src/lib/notifications/computeSendAt.test.ts (Vitest,
-- fonte de verdade). Roda com: npx supabase test db
-- America/Sao_Paulo = UTC-3 (sem horário de verão). Preferências do Vitest: sono 22:00–07:00 (eventos: 23:00–06:00),
-- diurno véspera 20h, noturno mesmo dia 15h, urgentes permitidos, silêncio pós-noturno ligado.
begin;

select plan(23);

create function pg_temp.at(p text) returns timestamptz language sql as $$ select (p || '-03')::timestamptz $$;
-- lembrete: (início, turno, pref diurna, pref noturna, silêncio pós-noturno, fim dos outros noturnos, now)
create function pg_temp.rem(
  p_start text, p_period text, p_day text, p_night text, p_post boolean default true,
  p_ends text[] default '{}', p_now text default null
) returns timestamptz language sql as $$
  select public.notif_reminder_at(
    pg_temp.at(p_start), p_period, p_day, p_night, '22:00', '07:00', p_post,
    coalesce((select array_agg(pg_temp.at(e)) from unnest(p_ends) e), '{}'::timestamptz[]),
    case when p_now is null then null else pg_temp.at(p_now) end)
$$;
-- evento: (criado em, urgente, permite urgentes, fim dos noturnos)
create function pg_temp.ev(p_created text, p_urgent boolean default false, p_allow boolean default true,
  p_ends text[] default '{}') returns timestamptz language sql as $$
  select public.notif_event_send_at(
    pg_temp.at(p_created), '23:00', '06:00', true,
    coalesce((select array_agg(pg_temp.at(e)) from unnest(p_ends) e), '{}'::timestamptz[]),
    p_urgent, p_allow)
$$;

-- computeShiftReminder
select is(pg_temp.rem('2026-12-02T07:00', 'day', 'eve_20h', 'same_day_15h'), pg_temp.at('2026-12-01T20:00'),
  'diurno: véspera às 20h');
select is(pg_temp.rem('2026-12-02T07:00', 'day', 'eve_21h', 'same_day_15h'), pg_temp.at('2026-12-01T21:00'),
  'diurno: véspera às 21h');
select is(pg_temp.rem('2026-12-02T07:00', 'day', 'same_day_05h', 'same_day_15h'), pg_temp.at('2026-12-01T22:00'),
  'diurno 05h do dia cai no sono e vai para o início do sono (22h da véspera)');
select is(pg_temp.rem('2026-12-02T19:00', 'night', 'eve_20h', 'same_day_15h'), pg_temp.at('2026-12-02T15:00'),
  'noturno: mesmo dia às 15h');
select is(pg_temp.rem('2026-12-02T07:00', 'day', 'off', 'same_day_15h'), null, 'diurno off retorna null');
select is(pg_temp.rem('2026-12-02T19:00', 'night', 'eve_20h', 'off'), null, 'noturno off retorna null');
select is(pg_temp.rem('2026-12-02T19:00', 'night', 'eve_20h', 'same_day_12h', true, array['2026-12-02T07:00']),
  pg_temp.at('2026-12-02T14:00'), 'noturno logo após outro noturno com 12h: vai para o FIM da janela pós-noturno (14h)');
select is(pg_temp.rem('2026-12-02T19:00', 'night', 'eve_20h', 'same_day_12h', false, array['2026-12-02T07:00']),
  pg_temp.at('2026-12-02T12:00'), 'sem silêncio pós-noturno mantém 12h');
select is(pg_temp.rem('2026-12-02T19:00', 'night', 'eve_20h', 'same_day_15h', true, '{}', '2026-12-02T16:00'),
  pg_temp.at('2026-12-02T16:00'), 'não vai para o passado: usa now');
select is(pg_temp.rem('2026-12-02T19:00', 'night', 'eve_20h', 'same_day_15h', true, '{}', '2026-12-02T20:00'),
  null, 'nunca depois do início do plantão');

-- Casos extras do porte (o Vitest não cobre, mas o comportamento vale igual)
select is(pg_temp.rem('2026-12-02T07:00', 'day', 'eve_20h', 'same_day_15h', true, '{}', '2026-12-01T21:00'),
  pg_temp.at('2026-12-01T21:00'), 'véspera já passou: usa agora');
select is(pg_temp.rem('2026-12-02T07:00', 'day', 'eve_20h', 'same_day_15h', true, '{}', '2026-12-01T23:00'),
  null, 'agora cai no sono e o sono só acaba no início do plantão: sem lembrete');
select is(pg_temp.rem('2026-12-02T07:00', 'day', 'eve_20h', 'same_day_15h', true, '{}', '2026-12-02T08:00'),
  null, 'plantão já começou: sem lembrete');

-- computeEventSendAt (sono 23:00–06:00)
select is(pg_temp.ev('2026-12-01T10:00'), pg_temp.at('2026-12-01T10:00'), 'fora do silêncio: imediato');
select is(pg_temp.ev('2026-12-01T23:00:01'), pg_temp.at('2026-12-02T06:00'), 'pedido de troca às 23h00m01s: 06h do dia seguinte');
select is(pg_temp.ev('2026-12-01T23:30'), pg_temp.at('2026-12-02T06:00'), 'pedido de troca às 23h30: 06h do dia seguinte');
select is(pg_temp.ev('2026-12-01T23:00'), pg_temp.at('2026-12-01T23:00'), 'exatamente no início do sono ainda é permitido');
select is(pg_temp.ev('2026-12-02T06:00'), pg_temp.at('2026-12-02T06:00'), 'exatamente no fim do sono é permitido');
select is(pg_temp.ev('2026-12-01T23:30', true), pg_temp.at('2026-12-01T23:30'), 'urgente: imediato mesmo no silêncio');
select is(pg_temp.ev('2026-12-01T23:30', true, false), pg_temp.at('2026-12-02T06:00'),
  'urgente com allowUrgent desligado respeita o silêncio');
select is(pg_temp.ev('2026-12-02T09:00', false, true, array['2026-12-02T07:00']), pg_temp.at('2026-12-02T14:00'),
  'após noturno: adia para 14h');
select is(public.notif_event_send_at(pg_temp.at('2026-12-02T03:00'), '23:00', '08:00', true,
    array[pg_temp.at('2026-12-02T07:00')], false, true),
  pg_temp.at('2026-12-02T14:00'), 'sono até 08h e pós-noturno encadeados: 03h vai para 08h e depois 14h');
select is(public.notif_event_send_at(pg_temp.at('2026-12-01T12:00'), '10:00', '10:00', true, '{}', false, true),
  pg_temp.at('2026-12-01T12:00'), 'início = fim do sono: sem janela de sono');

select * from finish();
rollback;
