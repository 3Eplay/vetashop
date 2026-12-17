-- =====================================================================
-- VetaShop · Carrusel del inicio: imagen y textos de cada juego, editables desde el panel
-- Requiere: schema.sql (is_admin) y schema-esports-comunidad.sql (bucket 'esports').
-- Se puede correr más de una vez.
--
-- Prioridad en el sitio: lo cargado acá > assets/promos.json > fondo de color.
-- Una fila con image_url vacío ('') muestra el fondo de color aunque promos.json tenga imagen.
-- =====================================================================
create table if not exists public.home_slides (
  game_id text primary key check (game_id ~ '^[a-z0-9-]{2,30}$'),
  image_url text check (image_url is null or image_url = '' or image_url ~ '^https://'),
  kicker text check (kicker is null or length(kicker) <= 40),
  sub text check (sub is null or length(sub) <= 140),
  pos text not null default 'center 35%' check (pos ~ '^(left|center|right|[0-9]{1,3}%) (top|center|bottom|[0-9]{1,3}%)$'),
  updated_by uuid default auth.uid() references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.home_slides enable row level security;

drop policy if exists "home_slides public read" on public.home_slides;
create policy "home_slides public read" on public.home_slides for select to anon, authenticated using (true);

drop policy if exists "home_slides admin write" on public.home_slides;
create policy "home_slides admin write" on public.home_slides for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create or replace function public.touch_home_slide()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  return new;
end;
$$;
drop trigger if exists trg_touch_home_slide on public.home_slides;
create trigger trg_touch_home_slide before insert or update on public.home_slides
  for each row execute procedure public.touch_home_slide();

revoke all on public.home_slides from anon;
grant select on public.home_slides to anon, authenticated;
grant insert, update, delete on public.home_slides to authenticated;
