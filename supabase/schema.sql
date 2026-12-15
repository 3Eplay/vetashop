-- VetaShop ecosystem base (run in Supabase SQL editor)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  whatsapp text,
  favorite_game text,
  avatar_url text,
  role text not null default 'public' check (role in ('public','socio','creador','capitan','admin','programador','coowner','owner')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1))
  )
  on conflict (id) do update set email = excluded.email, updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute procedure public.set_updated_at();

drop policy if exists "profiles select own" on public.profiles;
create policy "profiles select own" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles
  for update using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select p.role from public.profiles p where p.id = auth.uid())
  );

drop policy if exists "profiles insert own" on public.profiles;
create policy "profiles insert own" on public.profiles
  for insert with check (auth.uid() = id and role = 'public');

-- perfil avatar
alter table public.profiles add column if not exists avatar_url text;

-- Teams (base)
create table if not exists public.teams (
  id bigint generated always as identity primary key,
  name text not null,
  game text,
  tag text,
  owner_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.teams enable row level security;
drop policy if exists "teams public read" on public.teams;
create policy "teams public read" on public.teams for select using (true);
drop policy if exists "teams owner insert" on public.teams;
-- create policy "teams owner insert" on public.teams for insert with check (auth.uid() = owner_id);
drop policy if exists "teams manager insert" on public.teams;
create policy "teams manager insert" on public.teams for insert
with check (
  auth.uid() = owner_id and exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('capitan','admin','owner','coowner','programador')
  )
);
drop policy if exists "teams owner update" on public.teams;
create policy "teams owner update" on public.teams for update using (auth.uid() = owner_id);

-- Tournaments (base)
create table if not exists public.tournaments (
  id bigint generated always as identity primary key,
  title text not null,
  game text,
  status text not null default 'draft' check (status in ('draft','open','live','finished')),
  starts_at timestamptz,
  prize text,
  created_at timestamptz not null default now()
);
alter table public.tournaments enable row level security;
drop policy if exists "tournaments public read" on public.tournaments;
create policy "tournaments public read" on public.tournaments for select using (status <> 'draft');

-- suggestions
create table if not exists public.suggestions (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  name text,
  contact text,
  message text not null check (length(trim(message)) between 3 and 1000),
  created_at timestamptz not null default now()
);
alter table public.suggestions enable row level security;
drop policy if exists "suggestions insert anyone" on public.suggestions;
create policy "suggestions insert anyone" on public.suggestions for insert to anon, authenticated
with check (length(trim(message)) between 3 and 1000);
drop policy if exists "suggestions read admin" on public.suggestions;
create policy "suggestions read admin" on public.suggestions for select using (
  exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin','owner','coowner','programador'))
);
