-- Trocar a regra apaga os plantões futuros da regra antiga que só tinham status gravado (P-02, A-14; achado em
-- 2026-12-08). Antes, um plantão futuro com folga (ou folga desfeita) da regra antiga continuava em `shift_overrides`
-- e o app o mostrava mesmo depois da troca de escala (ex.: os 24h de uma 24x72 trocada por 12x60).
-- Fica o que tem história: mudou de mãos (`shift_transfers`), tem falta/atestado (`shift_absences`), troca pessoal
-- (`personal_swaps`) ou pedido pendente de troca ou de folga apontando para ele.

create or replace function public.prune_ended_pattern_overrides(p_patterns uuid[])
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rows int;
begin
  delete from public.shift_overrides o
   using public.schedule_patterns sp
   where sp.id = o.pattern_id
     and sp.id = any(p_patterns)
     and not sp.active
     and o.starts_at >= coalesce(sp.ended_at, now())
     and o.status in ('scheduled', 'day_off')
     and not exists (select 1 from public.shift_transfers t where t.shift_id = o.id)
     and not exists (select 1 from public.shift_absences a where a.shift_id = o.id)
     and not exists (select 1 from public.personal_swaps ps where ps.shift_id = o.id)
     and not exists (
       select 1 from public.swap_requests r
        where r.status = 'pending'
          and (r.requester_shift_id = o.id or o.id = any(r.offered_shift_ids) or r.accepted_shift_id = o.id)
     )
     and not exists (
       select 1 from public.leave_requests l where l.status = 'pending' and o.id = any(l.shift_ids)
     );
  get diagnostics v_rows = row_count;
  return v_rows;
end;
$$;

revoke execute on function public.prune_ended_pattern_overrides(uuid[]) from public, anon, authenticated;

-- Mesma regra de 20261205000000_schedules.sql, agora limpando os plantões futuros da regra que sai.
create or replace function public.apply_pattern(p_group uuid, p_user uuid, p_pattern jsonb, p_by uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  f record;
  v_id uuid;
  v_old uuid[];
begin
  select * into f from public.pattern_fields(p_pattern);
  -- Serializa as mudanças da mesma pessoa no grupo.
  perform 1 from public.group_members m where m.group_id = p_group and m.user_id = p_user for update;

  with ended as (
    update public.schedule_patterns sp set active = false, ended_at = now()
     where sp.group_id = p_group and sp.user_id = p_user and sp.active
    returning sp.id
  )
  select coalesce(array_agg(id), '{}') into v_old from ended;
  perform public.prune_ended_pattern_overrides(v_old);

  insert into public.schedule_patterns (group_id, user_id, kind, parity, weekdays, start_time, anchor_start,
                                        duty_hours, cycle_hours, label, created_by)
  values (p_group, p_user, f.kind, f.parity, f.weekdays, f.start_time, f.anchor_start, f.duty_hours,
          f.cycle_hours, f.label, p_by)
  returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function public.apply_pattern(uuid, uuid, jsonb, uuid) from public, anon, authenticated;

-- Encerrar a escala pessoal também tira os futuros que só tinham status (P-02).
create or replace function public.end_personal_schedule(p_group uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_old uuid[];
begin
  if v_uid is null then
    raise exception 'Faça login para continuar.' using errcode = 'P0001';
  end if;
  perform public.personal_group_of(v_uid, p_group);
  with ended as (
    update public.schedule_patterns sp set active = false, ended_at = now()
     where sp.group_id = p_group and sp.user_id = v_uid and sp.active
    returning sp.id
  )
  select coalesce(array_agg(id), '{}') into v_old from ended;
  perform public.prune_ended_pattern_overrides(v_old);
  return cardinality(v_old) > 0;
end;
$$;

-- Limpa o que já ficou para trás em regras encerradas antes desta migration.
select public.prune_ended_pattern_overrides(array(select sp.id from public.schedule_patterns sp where not sp.active));
