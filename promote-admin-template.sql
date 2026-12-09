-- Run this in Supabase SQL Editor AFTER creating the manager user
-- Replace the email below with the exact email used in Authentication > Users.

insert into public.profiles (id, email, role, active)
select id, email, 'admin', true
from auth.users
where lower(email) = lower('PUT_YOUR_MANAGER_EMAIL_HERE')
on conflict (id) do update
set email = excluded.email,
    role = 'admin',
    active = true,
    updated_at = now();

-- Verification: this should show role = admin and active = true.
select u.email, p.id, p.role, p.active
from auth.users u
join public.profiles p on p.id = u.id
where lower(u.email) = lower('PUT_YOUR_MANAGER_EMAIL_HERE');
