-- =====================================================================
-- Invoices — additive schema for the Overdue Invoices tab in Organizer.
-- Run this in: Supabase Dashboard -> SQL Editor -> Run.
-- Safe to re-run.
-- =====================================================================

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null default '',
  company_id text not null default '',
  amount_due numeric(12,2) not null default 0,
  due_date date,
  contact text not null default '',          -- legacy free-text contact (kept for back-compat)
  contact_name text not null default '',
  contact_phone text not null default '',
  contact_email text not null default '',
  notes text default '',
  paid boolean not null default false,
  paid_at timestamptz,
  assigned_to uuid references auth.users(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Additive columns for installs that ran an earlier version of this script.
alter table public.invoices add column if not exists company_id    text not null default '';
alter table public.invoices add column if not exists assigned_to   uuid references auth.users(id) on delete set null;
alter table public.invoices add column if not exists contact_name  text not null default '';
alter table public.invoices add column if not exists contact_phone text not null default '';
alter table public.invoices add column if not exists contact_email text not null default '';

-- Backfill: legacy contact text moves into contact_name so nothing is lost.
update public.invoices
set contact_name = contact
where contact_name = '' and contact <> '';

-- Backfill: any existing invoice without an assignee defaults to its creator,
-- so previously-created rows remain visible to whoever made them.
update public.invoices
set assigned_to = created_by
where assigned_to is null and created_by is not null;

create index if not exists invoices_due_date_idx    on public.invoices (due_date);
create index if not exists invoices_paid_idx        on public.invoices (paid);
create index if not exists invoices_company_idx     on public.invoices (company_id);
create index if not exists invoices_assigned_to_idx on public.invoices (assigned_to);

drop trigger if exists invoices_touch on public.invoices;
create trigger invoices_touch before update on public.invoices
  for each row execute function public.touch_updated_at();

alter table public.invoices enable row level security;

-- Visibility model: invoices are private to admins (profiles.is_admin and
-- profiles.active). Nobody else can read, add, change or delete them.
-- is_admin() needs public.profiles.is_admin, added by access-schema.sql.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and is_admin and active
  );
$fn$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

drop policy if exists "invoices read"   on public.invoices;
drop policy if exists "invoices insert" on public.invoices;
drop policy if exists "invoices update" on public.invoices;
drop policy if exists "invoices delete" on public.invoices;
create policy "invoices read"
  on public.invoices for select to authenticated
  using (public.is_admin());
create policy "invoices insert"
  on public.invoices for insert to authenticated
  with check (public.is_admin());
create policy "invoices update"
  on public.invoices for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());
create policy "invoices delete"
  on public.invoices for delete to authenticated
  using (public.is_admin());

alter publication supabase_realtime add table public.invoices;

-- =====================================================================
-- Done. The Invoices page (/invoices) in the Organizer is now ready.
-- =====================================================================
