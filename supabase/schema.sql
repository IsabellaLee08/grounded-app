-- Grounded backend schema. Paste into Supabase > SQL Editor > Run (on a new, empty project).
create extension if not exists pgcrypto;

-- ---------- Tables ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  email text not null default '',
  major text not null default '',
  age text not null default '',
  bio text not null default '',
  interests text[] not null default '{}',
  onboarded boolean not null default false,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- Clubs and businesses. A club/business account owns exactly one row (owner_id).
-- Registrations start as 'pending' until an admin approves them.
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('club','business')),
  category text not null,
  description text not null default '',
  email text not null default '',
  website text not null default '',
  owner_id uuid unique references auth.users(id) on delete set null,
  status text not null default 'approved' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  date date not null,
  time text not null,
  location text not null,
  description text not null default '',
  cost text not null default 'Free',
  registration_link text,
  category text not null,
  org_id uuid not null references public.organizations(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  popular_majors text[] not null default '{}',
  submitted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.saved_events (
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  primary key (user_id, event_id)
);

create table public.follows (
  user_id uuid not null references auth.users(id) on delete cascade,
  org_id uuid not null references public.organizations(id) on delete cascade,
  primary key (user_id, org_id)
);

-- Secret approval links for emailed registrations. No policies: only the notify-admin
-- Edge Function (server key) and review_org_by_token below can read it.
create table public.org_approvals (
  org_id uuid primary key references public.organizations(id) on delete cascade,
  token uuid not null default gen_random_uuid(),
  notified_at timestamptz
);

-- Private settings read only by the Edge Functions' server key (no app access).
-- After running this file:  insert into public.app_settings values ('admin_email', 'you@virginia.edu');
create table public.app_settings (key text primary key, value text not null);

-- ---------- Helpers ----------
create or replace function public.is_admin() returns boolean
language sql security definer stable set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

-- True when the signed-in user owns this organization and it has been approved.
create or replace function public.owns_approved_org(org uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from public.organizations
    where id = org and owner_id = auth.uid() and status = 'approved'
  )
$$;

-- Create a profile row automatically when someone signs up.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email) values (new.id, coalesce(new.email, ''))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Every pending registration gets a secret approval token.
create or replace function public.handle_new_org() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'pending' then
    insert into public.org_approvals (org_id) values (new.id) on conflict (org_id) do nothing;
  end if;
  return new;
end $$;

create trigger on_org_created after insert on public.organizations
  for each row execute function public.handle_new_org();

-- Follower counts across ALL users (only the counts; individual rows stay private).
create or replace function public.event_follower_counts()
returns table (event_id uuid, n int)
language sql security definer stable set search_path = public as $$
  select event_id, count(*)::int from public.saved_events group by event_id
$$;
create or replace function public.org_follower_counts()
returns table (org_id uuid, n int)
language sql security definer stable set search_path = public as $$
  select org_id, count(*)::int from public.follows group by org_id
$$;

-- ---------- Approval workflow ----------
-- Admin approves or rejects a registration from inside the app.
create or replace function public.review_org(org uuid, new_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only admins can review organizations'; end if;
  if new_status not in ('approved','rejected') then raise exception 'Invalid status'; end if;
  update public.organizations set status = new_status where id = org;
end $$;

-- Called by the review-org Edge Function when the admin taps the emailed link.
create or replace function public.review_org_by_token(org uuid, secret uuid, action text)
returns text
language plpgsql security definer set search_path = public as $$
declare
  o public.organizations;
begin
  select * into o from public.organizations
  where id = org and exists (select 1 from public.org_approvals a where a.org_id = org and a.token = secret);
  if not found then return 'This link is not valid.'; end if;
  if o.status <> 'pending' then return o.name || ' was already ' || o.status || '.'; end if;
  if action not in ('approve','reject') then return 'Unknown action.'; end if;
  update public.organizations
    set status = case action when 'approve' then 'approved' else 'rejected' end
    where id = org;
  return o.name || case action when 'approve' then ' is approved. They can now post events.' else ' was rejected.' end;
end $$;

-- Who can call what. Trigger functions are never called directly; review_org_by_token
-- is public on purpose (the emailed link runs without a login and checks the secret token).
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.handle_new_org() from public, anon, authenticated;
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.owns_approved_org(uuid) from public, anon;
revoke execute on function public.event_follower_counts() from public, anon;
revoke execute on function public.org_follower_counts() from public, anon;
revoke execute on function public.review_org(uuid, text) from public, anon;
revoke execute on function public.review_org_by_token(uuid, uuid, text) from public;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.owns_approved_org(uuid) to authenticated;
grant execute on function public.event_follower_counts() to authenticated;
grant execute on function public.org_follower_counts() to authenticated;
grant execute on function public.review_org(uuid, text) to authenticated;
grant execute on function public.review_org_by_token(uuid, uuid, text) to anon, authenticated;

-- ---------- Row Level Security ----------
alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.events enable row level security;
alter table public.saved_events enable row level security;
alter table public.follows enable row level security;
alter table public.org_approvals enable row level security;
alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;

-- profiles: see/edit only your own (admins can read all). Nobody can self-promote to admin.
create policy "profiles read own or admin" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "profiles update own" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated;
grant update (name, email, major, age, bio, interests, onboarded) on public.profiles to authenticated;

-- organizations: approved ones are public to members; owners see their own; admins see all.
-- Anyone signed in can register ONE organization, which starts as pending.
-- Owners edit their profile fields; only review_org / the emailed link change status.
create policy "orgs read" on public.organizations for select to authenticated
  using (status = 'approved' or owner_id = auth.uid() or public.is_admin());
create policy "orgs register" on public.organizations for insert to authenticated
  with check ((owner_id = auth.uid() and status = 'pending') or public.is_admin());
create policy "orgs owner or admin update" on public.organizations for update to authenticated
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());
create policy "orgs owner or admin delete" on public.organizations for delete to authenticated
  using (owner_id = auth.uid() or public.is_admin());
revoke update on public.organizations from authenticated;
grant update (name, type, category, description, email, website) on public.organizations to authenticated;

-- events: approved events are visible to members; approved clubs/businesses post,
-- edit and delete their own events (published right away); admins manage all.
create policy "events read" on public.events for select to authenticated
  using (status = 'approved' or submitted_by = auth.uid() or public.owns_approved_org(org_id) or public.is_admin());
create policy "events post" on public.events for insert to authenticated
  with check ((submitted_by = auth.uid() and public.owns_approved_org(org_id)) or public.is_admin());
create policy "events edit" on public.events for update to authenticated
  using (public.owns_approved_org(org_id) or public.is_admin())
  with check (public.owns_approved_org(org_id) or public.is_admin());
create policy "events delete" on public.events for delete to authenticated
  using (public.owns_approved_org(org_id) or public.is_admin());

-- follows / saved events: each user manages only their own rows.
create policy "saved own" on public.saved_events for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "follows own" on public.follows for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- Live updates ----------
alter publication supabase_realtime add table public.events;
alter publication supabase_realtime add table public.organizations;
