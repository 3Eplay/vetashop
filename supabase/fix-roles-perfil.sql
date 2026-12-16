-- REEMPLAZADO por supabase/fix-roles-jerarquia.sql: no aplicar este archivo.
-- =====================================================================
-- VetaShop · Corrección de seguridad: un usuario no puede cambiarse el rol
-- NO aplicar sin autorización del dueño del proyecto.
--
-- Problema: la política "profiles update own" (schema.sql) deja que cada
-- usuario actualice su propia fila de profiles, incluida la columna role.
-- Desde la consola del navegador alguien podía ponerse role = 'owner'.
--
-- Corrección: un trigger rechaza cambios de role hechos por quien no es
-- admin. La sincronización de creadores (sync_creator_role) sigue
-- funcionando porque marca la transacción como permitida.
-- No cambia columnas, datos ni el resto de las políticas.
-- =====================================================================

create or replace function public.guard_profile_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- SQL editor y service role (funciones del servidor) no tienen usuario: se permiten
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    if new.role is distinct from 'public'
       and coalesce(current_setting('veta.allow_role_change', true), '') <> 'on'
       and not public.is_admin() then
      new.role := 'public';
    end if;
    return new;
  end if;
  if new.role is distinct from old.role
     and coalesce(current_setting('veta.allow_role_change', true), '') <> 'on'
     and not public.is_admin() then
    raise exception 'Solo administración puede cambiar roles.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_role on public.profiles;
create trigger trg_guard_profile_role
  before insert or update on public.profiles
  for each row execute procedure public.guard_profile_role();

-- Misma función de schema-admin-live.sql, con el permiso explícito para el trigger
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
    perform set_config('veta.allow_role_change', 'on', true);
    update public.profiles
      set role = 'creador', updated_at = now()
      where id = auth.uid() and role not in ('admin','owner','coowner','programador','capitan');
    perform set_config('veta.allow_role_change', '', true);
  end if;
end;
$$;
grant execute on function public.sync_creator_role() to authenticated;
