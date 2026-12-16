-- =====================================================================
-- VetaShop · Fase 3: Veta Esports, Veta Community y En vivo
-- Ejecutar en el SQL editor de Supabase DESPUÉS de schema.sql,
-- schema-admin-live.sql y schema-roles-bans.sql.
--
-- Solo AGREGA: tablas nuevas, columnas nuevas en tournaments/teams,
-- políticas nuevas y funciones nuevas. No borra tablas, columnas ni
-- políticas existentes. Se puede ejecutar más de una vez.
--
-- Reglas que se mantienen:
--   * Un torneo se publica (open/live/finished) solo con el premio
--     pagado (trigger enforce_tournament_prize_paid, sin cambios).
--   * Crear equipos: has_permission('create_team') (sin cambios).
--   * Escritura de torneos por admin: política existente, sin cambios.
-- =====================================================================

-- ---------- helpers ----------
create or replace function public.current_nick()
returns text language sql stable security definer set search_path = public as $$
  select coalesce(
    nullif(trim(p.display_name), ''),
    nullif(split_part(coalesce(p.email, ''), '@', 1), ''),
    'Jugador')
  from public.profiles p where p.id = auth.uid();
$$;
grant execute on function public.current_nick() to authenticated;

create or replace function public.is_banned()
returns boolean language sql stable security definer set search_path = public, auth as $$
  select exists (
    select 1 from public.bans b
    where b.active and (
      b.user_id = auth.uid()
      or (b.email is not null and lower(b.email) = lower((select email from auth.users where id = auth.uid())))
    ));
$$;
grant execute on function public.is_banned() to authenticated;

-- Staff del en vivo: admins, roles con permiso manage_live o usuarios sumados a live_staff
create table if not exists public.live_staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nick text,
  added_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.live_staff enable row level security;

create or replace function public.is_live_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin()
      or public.has_permission('manage_live')
      or exists (select 1 from public.live_staff s where s.user_id = auth.uid());
$$;
grant execute on function public.is_live_staff() to authenticated, anon;

drop policy if exists "live_staff staff read" on public.live_staff;
create policy "live_staff staff read" on public.live_staff for select using (public.is_live_staff());
drop policy if exists "live_staff admin write" on public.live_staff;
create policy "live_staff admin write" on public.live_staff for all
  using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- TORNEOS (amplía la tabla existente)
-- =====================================================================
alter table public.tournaments add column if not exists origin text not null default 'Oficial';
alter table public.tournaments add column if not exists level text not null default 'Amateur';
alter table public.tournaments add column if not exists format text not null default 'BO3';
alter table public.tournaments add column if not exists type text not null default 'Eliminatoria directa';
alter table public.tournaments add column if not exists mode text not null default '5 vs 5';
alter table public.tournaments add column if not exists size int not null default 32;
alter table public.tournaments add column if not exists fee text;
alter table public.tournaments add column if not exists rules text;
alter table public.tournaments add column if not exists contact text;
alter table public.tournaments add column if not exists banner_url text;
alter table public.tournaments add column if not exists ends_at timestamptz;
alter table public.tournaments add column if not exists prizes jsonb not null default '[]'::jsonb;
alter table public.tournaments add column if not exists bracket jsonb not null default '{"teams":[],"res":{},"sched":{}}'::jsonb;

alter table public.tournaments drop constraint if exists tournaments_origin_check;
alter table public.tournaments add constraint tournaments_origin_check check (origin in ('Oficial','Liga','Comunidad'));
alter table public.tournaments drop constraint if exists tournaments_level_check;
alter table public.tournaments add constraint tournaments_level_check check (level in ('Profesional','Semi-profesional','Amateur'));
alter table public.tournaments drop constraint if exists tournaments_format_check;
alter table public.tournaments add constraint tournaments_format_check check (format in ('BO1','BO3','BO5','BO7','Por puntos'));
alter table public.tournaments drop constraint if exists tournaments_size_check;
alter table public.tournaments add constraint tournaments_size_check check (size in (16,32,64));

-- El organizador ve sus borradores (pendientes de aprobación)
drop policy if exists "tournaments select own" on public.tournaments;
create policy "tournaments select own" on public.tournaments for select
  using (organizer_id = auth.uid());

-- Cualquier usuario con cuenta puede proponer un torneo de la comunidad:
-- entra como borrador y con premio pendiente; admin lo aprueba y publica.
drop policy if exists "tournaments member propose" on public.tournaments;
create policy "tournaments member propose" on public.tournaments for insert
  with check (
    auth.uid() is not null and organizer_id = auth.uid()
    and status = 'draft' and prize_status = 'pending' and origin = 'Comunidad'
    and not public.is_banned()
  );

-- El organizador administra la llave y la configuración de su torneo
drop policy if exists "tournaments organizer update" on public.tournaments;
create policy "tournaments organizer update" on public.tournaments for update
  using (organizer_id = auth.uid()) with check (organizer_id = auth.uid());

drop policy if exists "tournaments organizer delete draft" on public.tournaments;
create policy "tournaments organizer delete draft" on public.tournaments for delete
  using (organizer_id = auth.uid() and status = 'draft');

-- El organizador NO puede tocar estado, premio pagado ni origen: eso es de admin
create or replace function public.guard_tournament_owner_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() or public.has_permission('manage_tournaments') then return new; end if;
  if new.status is distinct from old.status
     or new.prize_status is distinct from old.prize_status
     or new.prize_amount is distinct from old.prize_amount
     or new.prize_currency is distinct from old.prize_currency
     or new.admin_notes is distinct from old.admin_notes
     or new.origin is distinct from old.origin
     or new.organizer_id is distinct from old.organizer_id then
    raise exception 'Solo administración puede cambiar estado, premio u origen del torneo.';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_tournament_owner_guard on public.tournaments;
create trigger trg_tournament_owner_guard
  before update on public.tournaments
  for each row execute procedure public.guard_tournament_owner_fields();

-- =====================================================================
-- INSCRIPCIONES A TORNEOS
-- =====================================================================
create table if not exists public.tournament_registrations (
  id bigint generated always as identity primary key,
  tournament_id bigint not null references public.tournaments(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  team_name text not null check (length(trim(team_name)) between 2 and 30),
  game text,
  captain text not null check (length(trim(captain)) between 1 and 40),
  email text not null check (email ~* '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$'),
  phone text not null,
  members jsonb not null default '[]'::jsonb check (jsonb_typeof(members) = 'array' and jsonb_array_length(members) between 1 and 8),
  logo_url text,
  created_at timestamptz not null default now()
);
create unique index if not exists tournament_registrations_team_uidx
  on public.tournament_registrations (tournament_id, lower(team_name));
create index if not exists tournament_registrations_user_idx on public.tournament_registrations (user_id);
alter table public.tournament_registrations enable row level security;

create or replace function public.check_tournament_registration()
returns trigger language plpgsql security definer set search_path = public as $$
declare t public.tournaments%rowtype; used int; min_players int;
begin
  select * into t from public.tournaments where id = new.tournament_id;
  if not found then raise exception 'El torneo no existe.'; end if;
  if t.status <> 'open' then raise exception 'Las inscripciones de este torneo no están abiertas.'; end if;
  if public.is_banned() then raise exception 'Tu cuenta no puede inscribirse.'; end if;
  select count(*) into used from public.tournament_registrations where tournament_id = new.tournament_id;
  if used >= t.size then raise exception 'No quedan cupos en este torneo.'; end if;
  min_players := coalesce(nullif(regexp_replace(t.mode, '\D.*$', ''), '')::int, 1);
  if jsonb_array_length(new.members) < min_players then
    raise exception 'La modalidad pide al menos % jugador(es).', min_players;
  end if;
  new.user_id := auth.uid();
  return new;
end;
$$;
drop trigger if exists trg_check_tournament_registration on public.tournament_registrations;
create trigger trg_check_tournament_registration
  before insert on public.tournament_registrations
  for each row execute procedure public.check_tournament_registration();

drop policy if exists "registrations insert own" on public.tournament_registrations;
create policy "registrations insert own" on public.tournament_registrations for insert
  with check (auth.uid() is not null and user_id = auth.uid());
drop policy if exists "registrations read own organizer admin" on public.tournament_registrations;
create policy "registrations read own organizer admin" on public.tournament_registrations for select
  using (
    user_id = auth.uid() or public.is_admin()
    or exists (select 1 from public.tournaments t where t.id = tournament_id and t.organizer_id = auth.uid())
  );
drop policy if exists "registrations delete own organizer admin" on public.tournament_registrations;
create policy "registrations delete own organizer admin" on public.tournament_registrations for delete
  using (
    public.is_admin()
    or exists (select 1 from public.tournaments t where t.id = tournament_id and t.organizer_id = auth.uid())
    or (user_id = auth.uid() and exists (select 1 from public.tournaments t where t.id = tournament_id and t.status in ('open','draft')))
  );

-- Vista pública: solo equipo, juego, logo y nicks (sin email, teléfono ni IDs).
-- Corre con los permisos del dueño de la vista a propósito, para exponer solo estas columnas.
create or replace view public.tournament_teams_public as
  select r.id, r.tournament_id, r.team_name, r.game, r.logo_url,
         coalesce((select jsonb_agg(m ->> 'nick') from jsonb_array_elements(r.members) m), '[]'::jsonb) as players,
         r.created_at
  from public.tournament_registrations r
  join public.tournaments t on t.id = r.tournament_id
  where t.status <> 'draft';
-- Solo lectura: la vista corre con permisos del dueño, así que no se puede escribir a través de ella
revoke all on public.tournament_teams_public from public, anon, authenticated;
grant select on public.tournament_teams_public to anon, authenticated;

-- =====================================================================
-- EQUIPOS (amplía la tabla existente)
-- =====================================================================
alter table public.teams add column if not exists logo_url text;

-- =====================================================================
-- IMÁGENES (banners de torneos y logos de equipos)
-- Bucket público de lectura; cada usuario sube solo dentro de su carpeta <uid>/
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('esports', 'esports', true, 1048576, array['image/png','image/jpeg','image/webp'])
on conflict (id) do nothing;

drop policy if exists "esports images upload own folder" on storage.objects;
create policy "esports images upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'esports' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "esports images delete own folder" on storage.objects;
create policy "esports images delete own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'esports' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- =====================================================================
-- SCRIMS
-- =====================================================================
create table if not exists public.scrims (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  owner_nick text,
  team text not null check (length(trim(team)) between 2 and 30),
  game text not null,
  mode text not null default '5 vs 5',
  level text not null default 'Amateur',
  starts_at timestamptz not null,
  notes text check (notes is null or length(notes) <= 300),
  status text not null default 'Abierto' check (status in ('Abierto','Confirmado','Finalizado','Cancelado')),
  rival text,
  created_at timestamptz not null default now()
);
alter table public.scrims enable row level security;

-- El contacto queda aparte: solo lo ven el dueño, el rival aceptado y admin
create table if not exists public.scrim_contacts (
  scrim_id bigint primary key references public.scrims(id) on delete cascade,
  contact text not null check (length(trim(contact)) between 3 and 60)
);
alter table public.scrim_contacts enable row level security;

create table if not exists public.scrim_requests (
  id bigint generated always as identity primary key,
  scrim_id bigint not null references public.scrims(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nick text,
  team text not null check (length(trim(team)) between 2 and 30),
  msg text check (msg is null or length(msg) <= 120),
  status text not null default 'Pendiente' check (status in ('Pendiente','Aceptado','Rechazado')),
  created_at timestamptz not null default now(),
  unique (scrim_id, user_id)
);
alter table public.scrim_requests enable row level security;

create or replace function public.scrim_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_banned() then raise exception 'Tu cuenta no puede publicar scrims.'; end if;
  if new.starts_at < now() then raise exception 'Elegí una fecha futura.'; end if;
  new.owner_id := auth.uid(); new.owner_nick := public.current_nick();
  new.status := 'Abierto'; new.rival := null;
  return new;
end;
$$;
drop trigger if exists trg_scrim_before_insert on public.scrims;
create trigger trg_scrim_before_insert before insert on public.scrims
  for each row execute procedure public.scrim_before_insert();

create or replace function public.scrim_guard_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() then return new; end if;
  if new.owner_id is distinct from old.owner_id or new.owner_nick is distinct from old.owner_nick then
    raise exception 'No se puede cambiar el dueño del scrim.';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_scrim_guard_update on public.scrims;
create trigger trg_scrim_guard_update before update on public.scrims
  for each row execute procedure public.scrim_guard_update();

create or replace function public.scrim_request_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare s public.scrims%rowtype;
begin
  select * into s from public.scrims where id = new.scrim_id;
  if not found or s.status <> 'Abierto' then raise exception 'Este scrim ya no recibe pedidos.'; end if;
  if s.owner_id = auth.uid() then raise exception 'No podés pedir tu propio scrim.'; end if;
  if public.is_banned() then raise exception 'Tu cuenta no puede pedir scrims.'; end if;
  new.user_id := auth.uid(); new.nick := public.current_nick(); new.status := 'Pendiente';
  return new;
end;
$$;
drop trigger if exists trg_scrim_request_before_insert on public.scrim_requests;
create trigger trg_scrim_request_before_insert before insert on public.scrim_requests
  for each row execute procedure public.scrim_request_before_insert();

drop policy if exists "scrims public read" on public.scrims;
create policy "scrims public read" on public.scrims for select using (true);
drop policy if exists "scrims insert own" on public.scrims;
create policy "scrims insert own" on public.scrims for insert with check (auth.uid() is not null and owner_id = auth.uid());
drop policy if exists "scrims update owner admin" on public.scrims;
create policy "scrims update owner admin" on public.scrims for update
  using (owner_id = auth.uid() or public.is_admin()) with check (owner_id = auth.uid() or public.is_admin());

drop policy if exists "scrim_contacts insert owner" on public.scrim_contacts;
create policy "scrim_contacts insert owner" on public.scrim_contacts for insert
  with check (exists (select 1 from public.scrims s where s.id = scrim_id and s.owner_id = auth.uid()));
drop policy if exists "scrim_contacts read parties" on public.scrim_contacts;
create policy "scrim_contacts read parties" on public.scrim_contacts for select using (
  public.is_admin()
  or exists (select 1 from public.scrims s where s.id = scrim_id and s.owner_id = auth.uid())
  or exists (select 1 from public.scrims s join public.scrim_requests r on r.scrim_id = s.id
             where s.id = scrim_id and s.status in ('Confirmado','Finalizado') and r.user_id = auth.uid() and r.status = 'Aceptado')
);

drop policy if exists "scrim_requests insert own" on public.scrim_requests;
create policy "scrim_requests insert own" on public.scrim_requests for insert
  with check (auth.uid() is not null and user_id = auth.uid());
drop policy if exists "scrim_requests read parties" on public.scrim_requests;
create policy "scrim_requests read parties" on public.scrim_requests for select using (
  user_id = auth.uid() or public.is_admin()
  or exists (select 1 from public.scrims s where s.id = scrim_id and s.owner_id = auth.uid())
);
drop policy if exists "scrim_requests update owner" on public.scrim_requests;
create policy "scrim_requests update owner" on public.scrim_requests for update using (
  public.is_admin() or exists (select 1 from public.scrims s where s.id = scrim_id and s.owner_id = auth.uid())
);
drop policy if exists "scrim_requests delete own pending" on public.scrim_requests;
create policy "scrim_requests delete own pending" on public.scrim_requests for delete
  using (user_id = auth.uid() and status = 'Pendiente');

-- Aceptar un pedido: confirma el scrim, guarda el rival y rechaza el resto (atómico)
create or replace function public.scrim_accept(p_request bigint)
returns void language plpgsql security definer set search_path = public as $$
declare r public.scrim_requests%rowtype; s public.scrims%rowtype;
begin
  select * into r from public.scrim_requests where id = p_request;
  if not found then raise exception 'Pedido inexistente.'; end if;
  select * into s from public.scrims where id = r.scrim_id for update;
  if s.owner_id <> auth.uid() and not public.is_admin() then raise exception 'No es tu scrim.'; end if;
  if s.status <> 'Abierto' then raise exception 'El scrim ya no está abierto.'; end if;
  update public.scrims set status = 'Confirmado', rival = r.team where id = s.id;
  update public.scrim_requests set status = case when id = r.id then 'Aceptado' else 'Rechazado' end
    where scrim_id = s.id and (id = r.id or status = 'Pendiente');
end;
$$;
grant execute on function public.scrim_accept(bigint) to authenticated;

-- =====================================================================
-- ROSTERS VETA y FICHAJES (lectura pública, edición de admin)
-- =====================================================================
create table if not exists public.rosters (
  id bigint generated always as identity primary key,
  name text not null check (length(trim(name)) between 1 and 28),
  tag text,
  kind text,
  color text not null default '#7c4dff' check (color ~ '^#[0-9a-fA-F]{6}$'),
  starters jsonb not null default '[{"role":"Jg","nick":""},{"role":"Exp","nick":""},{"role":"Roam","nick":""},{"role":"Mid","nick":""},{"role":"Gold","nick":""}]'::jsonb,
  subs jsonb not null default '[]'::jsonb check (jsonb_typeof(subs) = 'array' and jsonb_array_length(subs) <= 5),
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.rosters enable row level security;

create table if not exists public.roster_matches (
  id bigint generated always as identity primary key,
  roster_id bigint not null references public.rosters(id) on delete cascade,
  played_on date not null,
  result text not null check (result in ('W','L')),
  rival text,
  event text,
  created_at timestamptz not null default now()
);
alter table public.roster_matches enable row level security;

create table if not exists public.roster_transfers (
  id bigint generated always as identity primary key,
  type text not null check (type in ('Alta','Baja','Traspaso','Cambio')),
  player text not null,
  from_label text,
  to_label text,
  slot text,
  note text,
  created_at timestamptz not null default now()
);
alter table public.roster_transfers enable row level security;

do $$ declare t text; begin
  foreach t in array array['rosters','roster_matches','roster_transfers'] loop
    execute format('drop policy if exists "%1$s public read" on public.%1$I', t);
    execute format('create policy "%1$s public read" on public.%1$I for select using (true)', t);
    execute format('drop policy if exists "%1$s admin write" on public.%1$I', t);
    execute format('create policy "%1$s admin write" on public.%1$I for all using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- =====================================================================
-- EN VIVO: transmisión, programación, casters y chat
-- =====================================================================
-- live_streams ya existe (admin). Se suma escritura para el staff del en vivo.
drop policy if exists "live_streams staff write" on public.live_streams;
create policy "live_streams staff write" on public.live_streams for all
  using (public.is_live_staff()) with check (public.is_live_staff());

create table if not exists public.live_events (
  id bigint generated always as identity primary key,
  title text not null check (length(trim(title)) between 1 and 80),
  detail text,
  state text not null default 'Próximo' check (state in ('Próximo','En vivo','Finalizado')),
  sort int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.live_events enable row level security;

-- Casters oficiales: arranca vacío; solo aparecen los que cargue el staff
create table if not exists public.casters (
  id bigint generated always as identity primary key,
  name text not null check (length(trim(name)) between 1 and 40),
  role_text text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.casters enable row level security;

do $$ declare t text; begin
  foreach t in array array['live_events','casters'] loop
    execute format('drop policy if exists "%1$s public read" on public.%1$I', t);
    execute format('create policy "%1$s public read" on public.%1$I for select using (true)', t);
    execute format('drop policy if exists "%1$s staff write" on public.%1$I', t);
    execute format('create policy "%1$s staff write" on public.%1$I for all using (public.is_live_staff()) with check (public.is_live_staff())', t);
  end loop;
end $$;

create table if not exists public.live_chat (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nick text,
  is_staff boolean not null default false,
  text text not null check (length(trim(text)) between 1 and 200),
  created_at timestamptz not null default now()
);
create index if not exists live_chat_created_idx on public.live_chat (created_at desc);
alter table public.live_chat enable row level security;

create or replace function public.live_chat_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_banned() then raise exception 'Tu cuenta no puede escribir en el chat.'; end if;
  if exists (select 1 from public.live_chat where user_id = auth.uid() and created_at > now() - interval '1500 milliseconds') then
    raise exception 'Esperá un momento antes de escribir de nuevo.';
  end if;
  new.user_id := auth.uid(); new.nick := public.current_nick(); new.is_staff := public.is_live_staff();
  new.created_at := now();
  return new;
end;
$$;
drop trigger if exists trg_live_chat_before_insert on public.live_chat;
create trigger trg_live_chat_before_insert before insert on public.live_chat
  for each row execute procedure public.live_chat_before_insert();

drop policy if exists "live_chat public read" on public.live_chat;
create policy "live_chat public read" on public.live_chat for select using (true);
drop policy if exists "live_chat insert own" on public.live_chat;
create policy "live_chat insert own" on public.live_chat for insert with check (auth.uid() is not null and user_id = auth.uid());
drop policy if exists "live_chat staff delete" on public.live_chat;
create policy "live_chat staff delete" on public.live_chat for delete using (public.is_live_staff());

-- Sumar staff por nickname (lo hace admin; busca en profiles con sus permisos)
create or replace function public.live_staff_add(p_nick text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid; n text;
begin
  if not public.is_admin() then raise exception 'Solo administración.'; end if;
  select id, display_name into uid, n from public.profiles where lower(trim(display_name)) = lower(trim(p_nick)) limit 1;
  if uid is null then raise exception 'No hay una cuenta con ese nickname.'; end if;
  insert into public.live_staff (user_id, nick, added_by) values (uid, n, auth.uid())
    on conflict (user_id) do update set nick = excluded.nick;
  return n;
end;
$$;
grant execute on function public.live_staff_add(text) to authenticated;

-- =====================================================================
-- VETA COMMUNITY: muro, likes y redes oficiales
-- =====================================================================
create table if not exists public.community_posts (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nick text,
  type text not null default '' check (type in ('','Busco equipo','Busco jugador')),
  text text not null check (length(trim(text)) between 1 and 240),
  created_at timestamptz not null default now()
);
create index if not exists community_posts_created_idx on public.community_posts (created_at desc);
alter table public.community_posts enable row level security;

create or replace function public.community_post_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_banned() then raise exception 'Tu cuenta no puede publicar.'; end if;
  if exists (select 1 from public.community_posts where user_id = auth.uid() and created_at > now() - interval '20 seconds') then
    raise exception 'Esperá unos segundos antes de publicar de nuevo.';
  end if;
  new.user_id := auth.uid(); new.nick := public.current_nick(); new.created_at := now();
  return new;
end;
$$;
drop trigger if exists trg_community_post_before_insert on public.community_posts;
create trigger trg_community_post_before_insert before insert on public.community_posts
  for each row execute procedure public.community_post_before_insert();

drop policy if exists "community_posts public read" on public.community_posts;
create policy "community_posts public read" on public.community_posts for select using (true);
drop policy if exists "community_posts insert own" on public.community_posts;
create policy "community_posts insert own" on public.community_posts for insert with check (auth.uid() is not null and user_id = auth.uid());
drop policy if exists "community_posts delete own or mod" on public.community_posts;
create policy "community_posts delete own or mod" on public.community_posts for delete
  using (user_id = auth.uid() or public.is_live_staff());

create table if not exists public.community_likes (
  post_id bigint not null references public.community_posts(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table public.community_likes enable row level security;
drop policy if exists "community_likes read own" on public.community_likes;
create policy "community_likes read own" on public.community_likes for select using (user_id = auth.uid());
drop policy if exists "community_likes insert own" on public.community_likes;
create policy "community_likes insert own" on public.community_likes for insert with check (auth.uid() is not null and user_id = auth.uid());
drop policy if exists "community_likes delete own" on public.community_likes;
create policy "community_likes delete own" on public.community_likes for delete using (user_id = auth.uid());

-- Muro con cantidad de likes (sin exponer quién dio like)
create or replace view public.community_feed as
  select p.id, p.user_id, p.nick, p.type, p.text, p.created_at,
         (select count(*) from public.community_likes l where l.post_id = p.id)::int as likes
  from public.community_posts p;
-- Solo lectura: la vista corre con permisos del dueño, así que no se puede escribir a través de ella
revoke all on public.community_feed from public, anon, authenticated;
grant select on public.community_feed to anon, authenticated;

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table public.site_settings enable row level security;
drop policy if exists "site_settings public read" on public.site_settings;
create policy "site_settings public read" on public.site_settings for select using (true);
drop policy if exists "site_settings admin write" on public.site_settings;
create policy "site_settings admin write" on public.site_settings for all
  using (public.is_admin()) with check (public.is_admin());
