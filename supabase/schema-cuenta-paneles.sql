-- =====================================================================
-- VetaShop · Cuenta, Mis compras, Mis usuarios de juegos, Novedades y Paneles
-- Ejecutar DESPUÉS de schema-esports-comunidad.sql. Solo AGREGA; se puede
-- ejecutar más de una vez.
-- =====================================================================

create or replace function public.is_creator()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_live_staff()
      or exists (select 1 from public.profiles where id = auth.uid() and role = 'creador');
$$;
grant execute on function public.is_creator() to authenticated, anon;

-- ---------- perfil de jugador (público) + datos personales (privados) ----------
create table if not exists public.player_profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  bio text check (bio is null or length(bio) <= 90),
  avatar_url text,
  banner_url text,
  main_role text check (main_role is null or main_role in ('','Jg','Exp','Roam','Mid','Gold')),
  rank text,
  division text,
  stars int check (stars is null or stars between 0 and 9999),
  rank_proof_url text,
  rank_status text not null default 'declarado' check (rank_status in ('declarado','pendiente','verificado','rechazado')),
  first_name text,
  last_name text,
  birth_date date,
  notif_seen_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.player_profiles enable row level security;

create or replace function public.guard_player_profile()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_live_staff() then new.updated_at := now(); return new; end if;
  if tg_op = 'UPDATE' then
    -- cambiar el rango vuelve a "declarado"; subir captura lo pasa a "pendiente"
    if (new.rank, new.division, new.stars) is distinct from (old.rank, old.division, old.stars) then
      new.rank_status := 'declarado';
    elsif new.rank_status is distinct from old.rank_status and new.rank_status <> 'pendiente' then
      raise exception 'Solo el staff verifica rangos.';
    end if;
  elsif new.rank_status not in ('declarado','pendiente') then
    new.rank_status := 'declarado';
  end if;
  if new.rank_status = 'pendiente' and new.rank_proof_url is null then new.rank_status := 'declarado'; end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists trg_guard_player_profile on public.player_profiles;
create trigger trg_guard_player_profile before insert or update on public.player_profiles
  for each row execute procedure public.guard_player_profile();

drop policy if exists "player_profiles own" on public.player_profiles;
create policy "player_profiles own" on public.player_profiles for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "player_profiles staff read" on public.player_profiles;
create policy "player_profiles staff read" on public.player_profiles for select using (public.is_live_staff());
drop policy if exists "player_profiles staff verify" on public.player_profiles;
create policy "player_profiles staff verify" on public.player_profiles for update
  using (public.is_live_staff()) with check (public.is_live_staff());

-- Tarjeta pública del jugador (sin nombre real, fecha de nacimiento ni captura)
create or replace view public.player_cards as
  select pp.user_id, coalesce(nullif(trim(p.display_name), ''), 'Jugador') as nick, pp.bio, pp.avatar_url, pp.banner_url,
         pp.main_role, pp.rank, pp.division, pp.stars, pp.rank_status
  from public.player_profiles pp join public.profiles p on p.id = pp.user_id;
-- Solo lectura: la vista corre con permisos del dueño, así que no se puede escribir a través de ella
revoke all on public.player_cards from public, anon, authenticated;
grant select on public.player_cards to anon, authenticated;

-- ---------- mis usuarios de juegos ----------
create table if not exists public.game_accounts (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  game text not null,
  region text,
  player_id text not null check (length(trim(player_id)) between 3 and 40),
  server text,
  nick text,
  created_at timestamptz not null default now()
);
create unique index if not exists game_accounts_uidx on public.game_accounts (user_id, game, player_id, coalesce(server, ''));
alter table public.game_accounts enable row level security;
drop policy if exists "game_accounts own" on public.game_accounts;
create policy "game_accounts own" on public.game_accounts for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- mis compras ----------
-- Copia para el historial del usuario. El pedido real sigue en el KV ORDERS de /api/create-order;
-- el estado lo actualiza administración (o, más adelante, el webhook de Mercado Pago).
create table if not exists public.user_orders (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  order_id text,
  game text not null,
  pack text not null,
  player_id text,
  method text,
  total text,
  status text not null default 'Pendiente' check (status in ('Pendiente','Aprobado','Entregado','Rechazado','Cancelado')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists user_orders_user_idx on public.user_orders (user_id, created_at desc);
alter table public.user_orders enable row level security;

create or replace function public.guard_user_order()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_admin() then new.updated_at := now(); return new; end if;
  if tg_op = 'INSERT' then new.status := 'Pendiente'; new.user_id := auth.uid(); return new; end if;
  if new.status is distinct from old.status and not (old.status = 'Pendiente' and new.status = 'Cancelado') then
    raise exception 'Solo administración cambia el estado del pedido.';
  end if;
  if (new.order_id, new.game, new.pack, new.total, new.method, new.player_id) is distinct from (old.order_id, old.game, old.pack, old.total, old.method, old.player_id) then
    raise exception 'El pedido no se puede modificar.';
  end if;
  new.updated_at := now(); return new;
end;
$$;
drop trigger if exists trg_guard_user_order on public.user_orders;
create trigger trg_guard_user_order before insert or update on public.user_orders
  for each row execute procedure public.guard_user_order();

drop policy if exists "user_orders insert own" on public.user_orders;
create policy "user_orders insert own" on public.user_orders for insert with check (auth.uid() is not null and user_id = auth.uid());
drop policy if exists "user_orders read own admin" on public.user_orders;
create policy "user_orders read own admin" on public.user_orders for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "user_orders update own admin" on public.user_orders;
create policy "user_orders update own admin" on public.user_orders for update
  using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
drop policy if exists "user_orders delete closed" on public.user_orders;
create policy "user_orders delete closed" on public.user_orders for delete
  using (public.is_admin() or (user_id = auth.uid() and status in ('Cancelado','Rechazado')));

-- ---------- novedades ----------
create table if not exists public.news (
  id bigint generated always as identity primary key,
  type text not null default 'Actualización' check (type in ('Lanzamiento','Actualización','Oferta','Torneo')),
  title text not null check (length(trim(title)) between 3 and 80),
  text text not null check (length(trim(text)) between 3 and 400),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.news enable row level security;
drop policy if exists "news public read" on public.news;
create policy "news public read" on public.news for select using (true);
drop policy if exists "news creator write" on public.news;
create policy "news creator write" on public.news for all using (public.is_creator()) with check (public.is_creator());

-- ---------- listado de usuarios para el panel (solo admin) ----------
create or replace function public.admin_users(p_query text default '')
returns table (id uuid, email text, display_name text, role text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.email, p.display_name, p.role, p.created_at from public.profiles p
  where public.is_admin()
    and (coalesce(p_query, '') = '' or p.email ilike '%' || p_query || '%' or p.display_name ilike '%' || p_query || '%')
  order by p.created_at desc limit 50;
$$;
grant execute on function public.admin_users(text) to authenticated;
