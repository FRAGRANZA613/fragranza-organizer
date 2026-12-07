-- =====================================================================
-- Mi día — calendario personal. Seguro de re-correr.
-- Correr en: Supabase Dashboard → SQL Editor → Run (y luego grants.sql).
--
-- Un solo registro por persona con todo su calendario en JSON: bloques,
-- pendientes por agendar, "mis 3 de hoy", notas y ajustes. Cada quien
-- ve y cambia solo el suyo.
-- =====================================================================

create table if not exists public.planner_state (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.planner_state enable row level security;

drop policy if exists "planner own read"   on public.planner_state;
drop policy if exists "planner own insert" on public.planner_state;
drop policy if exists "planner own update" on public.planner_state;
drop policy if exists "planner own delete" on public.planner_state;
create policy "planner own read"   on public.planner_state for select to authenticated using (user_id = auth.uid());
create policy "planner own insert" on public.planner_state for insert to authenticated with check (user_id = auth.uid());
create policy "planner own update" on public.planner_state for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "planner own delete" on public.planner_state for delete to authenticated using (user_id = auth.uid());

grant select, insert, update, delete on public.planner_state to authenticated, service_role;
-- =====================================================================

-- ---------------------------------------------------------------------
-- Enlace privado para suscribir el calendario en el iPhone / Mac.
-- /api/ics/<ics_token> lo lee con esta función (sin sesión).
-- ---------------------------------------------------------------------
alter table public.planner_state add column if not exists ics_token uuid not null default gen_random_uuid();
create unique index if not exists planner_state_ics_token_idx on public.planner_state (ics_token);

create or replace function public.planner_ics(p_token uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select data from public.planner_state where ics_token = p_token;
$$;
revoke all on function public.planner_ics(uuid) from public;
grant execute on function public.planner_ics(uuid) to anon, authenticated, service_role;
