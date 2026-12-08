-- Troca pessoal com contrapartida obrigatória (P-09; pedido do usuário em 2026-12-08).
-- Trocar é trocar o dia do plantão com alguém: o plantão recebido é obrigatório, tem de cair no mesmo mês civil do
-- plantão passado adiante (fuso do grupo, America/Sao_Paulo) e aceita início e duração livres, como o extra pessoal
-- (`add_personal_extra`): {date, period, startTime?, hours?}. Sem startTime vale o turno da escala. Trocas antigas sem
-- recebido continuam existindo e se desfazem como antes (`undo_personal_swap` não muda).
create or replace function public.register_personal_swap(
  p_shift text, p_contact uuid, p_note text default null, p_received jsonb default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_o public.shift_overrides;
  v_note text;
  v_tz text;
  v_date date;
  v_period text;
  v_time text;
  v_hours int;
  v_start timestamptz;
  v_end timestamptz;
  v_extra uuid;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  if p_contact is null or not exists (
    select 1 from public.personal_contacts c where c.id = p_contact and c.user_id = v_uid
  ) then
    raise exception 'Contato não encontrado.' using errcode = 'P0001';
  end if;
  if p_received is null or jsonb_typeof(p_received) <> 'object' then
    raise exception 'Informe o plantão que você recebe em troca.' using errcode = 'P0001';
  end if;
  v_note := public.clean_optional_note(p_note);
  v_o := public.personal_shift_lock(v_uid, p_shift);
  if v_o.status = 'day_off' then
    raise exception 'Esse plantão é uma folga. Desfaça a folga antes.' using errcode = 'P0001';
  end if;
  if v_o.status = 'absent' then
    raise exception 'Esse plantão tem falta ou atestado. Remova o registro antes.' using errcode = 'P0001';
  end if;
  if v_o.status <> 'scheduled' then
    raise exception 'Esse plantão já foi trocado.' using errcode = 'P0001';
  end if;

  select g.timezone into v_tz from public.groups g where g.id = v_o.group_id;
  begin
    v_date := (p_received ->> 'date')::date;
  exception when others then
    raise exception 'Escolha o dia do plantão que você recebe.' using errcode = 'P0001';
  end;
  v_period := p_received ->> 'period';
  if v_date is null or v_period is null or v_period not in ('day', 'night') then
    raise exception 'Escolha o dia e o turno do plantão que você recebe.' using errcode = 'P0001';
  end if;
  if date_trunc('month', v_date) <> date_trunc('month', v_o.starts_at at time zone v_tz) then
    raise exception 'O plantão que você recebe precisa ser no mesmo mês do que você passou.' using errcode = 'P0001';
  end if;

  v_time := p_received ->> 'startTime';
  if v_time is null then
    select r.starts_at, r.ends_at into v_start, v_end from public.extra_slot_range(v_o.group_id, v_date, v_period) r;
  else
    if v_time !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
      raise exception 'Horário de início inválido.' using errcode = 'P0001';
    end if;
    if jsonb_typeof(p_received -> 'hours') is distinct from 'number'
       or (p_received ->> 'hours')::numeric <> round((p_received ->> 'hours')::numeric)
       or (p_received ->> 'hours')::int not between 1 and 24 then
      raise exception 'A duração do plantão recebido deve ficar entre 1 e 24 horas.' using errcode = 'P0001';
    end if;
    v_hours := (p_received ->> 'hours')::int;
    v_start := (v_date + v_time::time) at time zone v_tz;
    v_end := v_start + make_interval(hours => v_hours);
  end if;

  perform set_config('app.personal_rpc', 'on', true);
  update public.shift_overrides o set status = 'given_away', updated_at = now() where o.id = p_shift;
  if public.has_shift_overlap(v_uid, v_start, v_end, '{}'::text[]) then
    raise exception 'Você já tem plantão nesse horário. Ninguém fica em dois plantões ao mesmo tempo.'
      using errcode = 'P0001';
  end if;
  insert into public.extra_shifts (group_id, date, period, starts_at, ends_at, slots, status, created_by)
  values (v_o.group_id, v_date, v_period, v_start, v_end, 1, 'filled', v_uid)
  returning id into v_extra;
  insert into public.extra_assignments (extra_id, user_id, group_id, status, responded_at)
  values (v_extra, v_uid, v_o.group_id, 'accepted', now());
  perform set_config('app.personal_rpc', 'off', true);

  insert into public.personal_swaps (user_id, group_id, shift_id, contact_id, received_extra_id, note)
  values (v_uid, v_o.group_id, p_shift, p_contact, v_extra, v_note)
  returning id into v_id;
  return v_id;
end;
$$;
