-- VetaShop admin/live/creator/tournament updates (run in Supabase SQL editor)

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','owner','coowner','programador'));
$$;

-- Profiles: allow admins to read/update roles
drop policy if exists "profiles select admin" on public.profiles;
create policy "profiles select admin" on public.profiles
  for select using (public.is_admin());
drop policy if exists "profiles update admin" on public.profiles;
create policy "profiles update admin" on public.profiles
  for update using (public.is_admin())
  with check (public.is_admin());

-- Creator whitelist (managed by admin)
create table if not exists public.creator_whitelist (
  id bigint generated always as identity primary key,
  twitch_login text not null,
  twitch_url text,
  display_name text,
  active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null
);
create unique index if not exists creator_whitelist_twitch_login_uidx on public.creator_whitelist (lower(twitch_login));
alter table public.creator_whitelist enable row level security;
drop policy if exists "creator_whitelist admin all" on public.creator_whitelist;
create policy "creator_whitelist admin all" on public.creator_whitelist
  for all using (public.is_admin())
  with check (public.is_admin());

-- Live streams
create table if not exists public.live_streams (
  id bigint generated always as identity primary key,
  title text not null,
  platform text not null default 'twitch',
  channel text not null,
  channel_url text,
  is_live boolean not null default false,
  starts_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.live_streams enable row level security;
drop policy if exists "live_streams public read" on public.live_streams;
create policy "live_streams public read" on public.live_streams for select using (true);
drop policy if exists "live_streams admin write" on public.live_streams;
create policy "live_streams admin write" on public.live_streams for all
  using (public.is_admin())
  with check (public.is_admin());

-- Tournament management fields
alter table public.tournaments add column if not exists organizer_id uuid references auth.users(id) on delete set null;
alter table public.tournaments add column if not exists organizer_name text;
alter table public.tournaments add column if not exists prize_amount numeric(12,2);
alter table public.tournaments add column if not exists prize_currency text default 'ARS';
alter table public.tournaments add column if not exists prize_status text not null default 'pending' check (prize_status in ('pending','paid','released','cancelled'));
alter table public.tournaments add column if not exists prize_notes text;
alter table public.tournaments add column if not exists admin_notes text;
alter table public.tournaments add column if not exists updated_at timestamptz not null default now();

-- Only admins can manage tournaments
drop policy if exists "tournaments admin write" on public.tournaments;
create policy "tournaments admin write" on public.tournaments for all
  using (public.is_admin())
  with check (public.is_admin());

-- Prize must be paid before tournament can be opened/live
create or replace function public.enforce_tournament_prize_paid()
returns trigger language plpgsql as $$
begin
  if new.status in ('open','live','finished') and coalesce(new.prize_status,'pending') <> 'paid' and coalesce(new.prize_status,'pending') <> 'released' then
    raise exception 'El premio debe estar pagado antes de abrir/publicar el torneo.';
  end if;
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists trg_tournament_prize_paid on public.tournaments;
create trigger trg_tournament_prize_paid
  before insert or update on public.tournaments
  for each row execute procedure public.enforce_tournament_prize_paid();

-- Suggestions: allow admin to read/delete
drop policy if exists "suggestions read admin" on public.suggestions;
create policy "suggestions read admin" on public.suggestions for select using (public.is_admin());
drop policy if exists "suggestions admin delete" on public.suggestions;
create policy "suggestions admin delete" on public.suggestions for delete
  using (public.is_admin());

-- Defensa extra: impedir escalada de rol por cliente (service_role/admin API queda permitido)
create or replace function public.prevent_role_self_escalation()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.role is distinct from old.role then
    -- allow server-side/service_role (no auth uid) or actual admins
    if auth.uid() is not null and not public.is_admin() then
      new.role := old.role;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_prevent_role_self_escalation on public.profiles;
create trigger trg_prevent_role_self_escalation
  before update on public.profiles
  for each row execute procedure public.prevent_role_self_escalation();

-- Sync creator role from Twitch login when user matches whitelist
create or replace function public.sync_creator_role()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  u auth.users%rowtype;
  login text;
  is_creator boolean;
begin
  select * into u from auth.users where id = auth.uid();
  if not found then return; end if;

  login := lower(coalesce(
    u.raw_user_meta_data ->> 'preferred_username',
    u.raw_user_meta_data ->> 'user_name',
    u.raw_user_meta_data ->> 'nickname',
    u.raw_user_meta_data ->> 'name',
    u.raw_user_meta_data ->> 'slug',
    ''
  ));
  if login = '' then return; end if;

  select exists (
    select 1 from public.creator_whitelist cw
    where cw.active = true and lower(cw.twitch_login) = login
  ) into is_creator;

  if is_creator then
    update public.profiles
      set role = 'creador', updated_at = now()
      where id = auth.uid() and role not in ('admin','owner','coowner','programador','capitan');
  end if;
end;
$$;

grant execute on function public.sync_creator_role() to authenticated;


-- Allow captain/admin/owner/coowner to create teams
drop policy if exists "teams manager insert" on public.teams;
create policy "teams manager insert" on public.teams for insert
with check (
  auth.uid() = owner_id and exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('capitan','admin','owner','coowner','programador')
  )
);

-- Expand profiles role check safely (if table already existed)
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('public','socio','creador','capitan','admin','programador','coowner','owner'));


-- Remove old permissive team insert policy (run once)
drop policy if exists "teams owner insert" on public.teams;
