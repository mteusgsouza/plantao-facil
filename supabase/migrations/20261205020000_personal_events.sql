-- Fase 4: agenda pessoal na conta. Compromissos (personal_events) deixam de ficar só no aparelho.
-- Regras: V-01 (invisível para todos os outros, nem o gerente vê, e não deixa ninguém "indisponível"),
-- V-04 (só aviso ao próprio usuário), V-05 (campo `source` já pronto para a importação do Google, Fase 9), A-13.
-- RLS: SÓ o dono lê, cria, edita e apaga. Nenhuma função security definer lê esta tabela (nem group_people).

create table if not exists public.personal_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  all_day boolean not null default false,
  note text check (char_length(note) <= 500),
  -- 'manual' = criado no app; 'google' = trazido do Google Agenda (Fase 9, escrito só pelo servidor).
  source text not null default 'manual' check (source in ('manual', 'google')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint personal_events_range check (ends_at > starts_at)
);

create index if not exists personal_events_user_ends_idx on public.personal_events (user_id, ends_at);

comment on table public.personal_events is
  'Compromissos pessoais (V-01): só o dono enxerga e mexe. Servem para mostrar e avisar o próprio usuário (V-04).';

drop trigger if exists personal_events_touch_updated_at on public.personal_events;
create trigger personal_events_touch_updated_at
  before update on public.personal_events
  for each row execute function public.touch_updated_at();

alter table public.personal_events enable row level security;
alter table public.personal_events force row level security;

revoke all on public.personal_events from anon, authenticated;
grant select, delete on public.personal_events to authenticated;
-- user_id (sempre o do token), source (sempre 'manual' pelo app) e datas de controle não vêm do cliente.
grant insert (id, title, starts_at, ends_at, all_day, note) on public.personal_events to authenticated;
grant update (title, starts_at, ends_at, all_day, note) on public.personal_events to authenticated;

drop policy if exists "personal_events: ler os meus" on public.personal_events;
create policy "personal_events: ler os meus" on public.personal_events
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "personal_events: criar os meus" on public.personal_events;
create policy "personal_events: criar os meus" on public.personal_events
  for insert to authenticated
  with check (user_id = (select auth.uid()) and source = 'manual');

drop policy if exists "personal_events: editar os meus" on public.personal_events;
create policy "personal_events: editar os meus" on public.personal_events
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "personal_events: apagar os meus" on public.personal_events;
create policy "personal_events: apagar os meus" on public.personal_events
  for delete to authenticated
  using (user_id = (select auth.uid()));
