-- Roles, permissions, bans (run in Supabase SQL editor)

create table if not exists public.role_permissions (
  role text primary key check (role in ('public','socio','creador','capitan','admin','programador','coowner','owner')),
  rank int not null default 100,
  can_buy boolean not null default true,
  can_create_team boolean not null default false,
  can_manage_tournaments boolean not null default false,
  can_manage_live boolean not null default false,
  can_manage_creators boolean not null default false,
  can_manage_roles boolean not null default false,
  can_manage_bans boolean not null default false,
  can_view_suggestions boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.role_permissions add column if not exists rank int not null default 100;

insert into public.role_permissions (role, rank, can_buy, can_create_team, can_manage_tournaments, can_manage_live, can_manage_creators, can_manage_roles, can_manage_bans, can_view_suggestions)
values
  ('owner', 10, true, true, true, true, true, true, true, true),
  ('coowner', 20, true, true, true, true, true, true, true, true),
  ('programador', 30, true, true, true, true, true, true, true, true),
  ('admin', 40, true, true, true, true, true, false, false, true),
  ('capitan', 50, true, true, false, false, false, false, false, false),
  ('creador', 60, true, false, false, false, false, false, false, false),
  ('socio', 70, true, false, false, false, false, false, false, false),
  ('public', 80, true, false, false, false, false, false, false, false)
on conflict (role) do update set rank = excluded.rank where public.role_permissions.rank = 100;

alter table public.role_permissions enable row level security;
drop policy if exists "role_permissions read all" on public.role_permissions;
create policy "role_permissions read all" on public.role_permissions for select using (true);
drop policy if exists "role_permissions admin write" on public.role_permissions;
create policy "role_permissions admin write" on public.role_permissions for all
  using (public.is_admin()) with check (public.is_admin());

create table if not exists public.bans (
  id bigint generated always as identity primary key,
  ip text,
  email text,
  user_id uuid references auth.users(id) on delete set null,
  reason text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null
);
create index if not exists bans_ip_idx on public.bans (ip);
create index if not exists bans_email_idx on public.bans (lower(email));
alter table public.bans enable row level security;
drop policy if exists "bans admin all" on public.bans;
create policy "bans admin all" on public.bans for all
  using (public.is_admin()) with check (public.is_admin());

-- helper: can current user perform action
create or replace function public.has_permission(action text)
returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select case action
      when 'buy' then rp.can_buy
      when 'create_team' then rp.can_create_team
      when 'manage_tournaments' then rp.can_manage_tournaments
      when 'manage_live' then rp.can_manage_live
      when 'manage_creators' then rp.can_manage_creators
      when 'manage_roles' then rp.can_manage_roles
      when 'manage_bans' then rp.can_manage_bans
      when 'view_suggestions' then rp.can_view_suggestions
      else false end
    from public.profiles p
    join public.role_permissions rp on rp.role = p.role
    where p.id = auth.uid()
  ), false);
$$;
grant execute on function public.has_permission(text) to authenticated, anon;

-- tighten teams insert to permission
drop policy if exists "teams manager insert" on public.teams;
create policy "teams manager insert" on public.teams for insert
with check (auth.uid() = owner_id and public.has_permission('create_team'));
