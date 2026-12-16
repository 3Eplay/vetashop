-- =====================================================================
-- VetaShop · Roles: jerarquía para admins y rol de creador desde Twitch
-- NO aplicar en la base real sin autorización del dueño del proyecto.
-- Reemplaza a supabase/fix-roles-perfil.sql (no aplicar los dos).
--
-- Qué corrige
-- 1. Un admin podía ponerse owner, o darle owner/coowner a otra cuenta.
--    Ahora cada rol solo asigna roles por debajo del suyo, y solo cambia
--    cuentas que están por debajo de él. Owner puede todo.
-- 2. El rol automático de creador no funcionaba: la protección
--    prevent_role_self_escalation deshacía el cambio. Ahora funciona.
-- 3. El creador se reconoce solo con los datos que entrega Twitch al
--    iniciar sesión (auth.identities), que el usuario no puede editar.
--    Antes se leían datos que el usuario sí puede cambiar a mano.
--    Un usuario solo puede ponerse 'creador' a sí mismo si su Twitch
--    está en la lista; ningún otro cambio de rol propio.
--
-- Qué NO cambia
-- - Columnas, datos, políticas ni el inicio de sesión.
-- - Lo que se hace desde el servidor con la clave secreta
--   (functions/api/admin.js) o desde el editor SQL: no tiene usuario y
--   queda permitido, igual que hoy.
-- =====================================================================

-- Jerarquía fija (no se lee de role_permissions porque esa tabla la editan admins)
create or replace function public.role_level(r text)
returns int language sql immutable as $$
  select case r
    when 'owner' then 100 when 'coowner' then 90 when 'programador' then 80
    when 'admin' then 70 when 'capitan' then 40 when 'creador' then 30
    when 'socio' then 20 else 10 end;
$$;

-- Login de la cuenta de Twitch vinculada; identity_data lo completa Twitch y el usuario no lo puede editar
create or replace function public.twitch_login_of(uid uuid)
returns text language sql stable security definer set search_path = public, auth as $$
  select nullif(lower(coalesce(
           i.identity_data ->> 'preferred_username', i.identity_data ->> 'user_name',
           i.identity_data ->> 'nickname', i.identity_data ->> 'slug', i.identity_data ->> 'name', '')), '')
    from auth.identities i
   where i.user_id = uid and i.provider = 'twitch'
   order by i.updated_at desc nulls last
   limit 1;
$$;
revoke execute on function public.twitch_login_of(uuid) from public, anon, authenticated;

create or replace function public.is_listed_creator(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.creator_whitelist cw
                  where cw.active and lower(cw.twitch_login) = public.twitch_login_of(uid));
$$;
revoke execute on function public.is_listed_creator(uuid) from public, anon, authenticated;

create or replace function public.prevent_role_self_escalation()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  actor text;
begin
  if tg_op <> 'UPDATE' or new.role is not distinct from old.role then return new; end if;
  -- servidor con clave secreta o editor SQL
  if auth.uid() is null then return new; end if;
  -- rol de creador: solo a uno mismo, solo desde public/socio y solo si su Twitch está en la lista
  if new.id = auth.uid() and new.role = 'creador' and old.role in ('public','socio')
     and public.is_listed_creator(auth.uid()) then
    return new;
  end if;
  select role into actor from public.profiles where id = auth.uid();
  if actor = 'owner' then return new; end if;
  if actor is null or not public.is_admin() then
    raise exception 'Solo administración puede cambiar roles.' using errcode = '42501';
  end if;
  if new.id = auth.uid() then
    raise exception 'No podés cambiar tu propio rol.' using errcode = '42501';
  end if;
  if public.role_level(old.role) >= public.role_level(actor) then
    raise exception 'No podés cambiar el rol de una cuenta de tu mismo nivel o superior.' using errcode = '42501';
  end if;
  if public.role_level(new.role) >= public.role_level(actor) then
    raise exception 'Solo podés asignar roles por debajo del tuyo.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_role_self_escalation on public.profiles;
create trigger trg_prevent_role_self_escalation
  before update on public.profiles
  for each row execute procedure public.prevent_role_self_escalation();

-- Si alguna vez se aplicó fix-roles-perfil.sql, se quita su trigger (este archivo lo reemplaza)
drop trigger if exists trg_guard_profile_role on public.profiles;

create or replace function public.sync_creator_role()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null or not public.is_listed_creator(auth.uid()) then return; end if;
  update public.profiles set role = 'creador', updated_at = now()
   where id = auth.uid() and role in ('public','socio');
end;
$$;
grant execute on function public.sync_creator_role() to authenticated;
