-- Attendance V3 - Supabase bootstrap schema
-- Run this file in Supabase Dashboard > SQL Editor as project owner.
-- The first release intentionally grants the full application payload only to active admins.

begin;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'employee' check (role in ('admin','supervisor','employee')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.app_state (
  id smallint primary key default 1 check (id = 1),
  payload jsonb not null default '{}'::jsonb,
  revision bigint not null default 1 check (revision > 0),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

-- Used by RLS. SECURITY DEFINER prevents profile-policy recursion.
create or replace function public.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = public
set row_security = off
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
      and p.active = true
  );
$$;

revoke all on function public.is_active_admin() from public;
grant execute on function public.is_active_admin() to authenticated;

-- A newly created Auth user gets a non-admin profile automatically.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
begin
  insert into public.profiles (id, email, role, active)
  values (new.id, new.email, 'employee', true)
  on conflict (id) do update
    set email = excluded.email,
        updated_at = now();
  return new;
end;
$$;

revoke all on function public.handle_new_auth_user() from public;

drop trigger if exists on_auth_user_created_attendance on auth.users;
create trigger on_auth_user_created_attendance
after insert on auth.users
for each row execute procedure public.handle_new_auth_user();

alter table public.profiles enable row level security;
alter table public.app_state enable row level security;

-- Profiles: a user may read their own role; only an admin may read other profiles.
drop policy if exists profiles_select_self_or_admin on public.profiles;
create policy profiles_select_self_or_admin
on public.profiles
for select
to authenticated
using (id = auth.uid() or public.is_active_admin());

-- Admins can manage profiles, but ordinary users cannot change their own role.
drop policy if exists profiles_admin_manage on public.profiles;
create policy profiles_admin_manage
on public.profiles
for all
to authenticated
using (public.is_active_admin())
with check (public.is_active_admin());

-- All employee, schedule, and payroll data is currently stored in one protected V3 payload.
-- Only an active admin can read or write this row. There is intentionally no anon policy.
drop policy if exists app_state_admin_select on public.app_state;
create policy app_state_admin_select
on public.app_state
for select
to authenticated
using (public.is_active_admin());

drop policy if exists app_state_admin_insert on public.app_state;
create policy app_state_admin_insert
on public.app_state
for insert
to authenticated
with check (public.is_active_admin());

drop policy if exists app_state_admin_update on public.app_state;
create policy app_state_admin_update
on public.app_state
for update
to authenticated
using (public.is_active_admin())
with check (public.is_active_admin());

revoke all on table public.profiles from anon, authenticated;
revoke all on table public.app_state from anon, authenticated;
grant select on table public.profiles to authenticated;
grant select, insert, update on table public.app_state to authenticated;

commit;

-- NEXT STEP (after creating your first Auth user): promote only that account.
-- Replace the email below with the exact email used in Supabase Authentication > Users.
-- Run this separately in SQL Editor:
-- update public.profiles
-- set role = 'admin', active = true, updated_at = now()
-- where id = (select id from auth.users where lower(email) = lower('admin@example.com'));
