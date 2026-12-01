-- Tabla de perfiles de usuario, sincronizada con auth.users.
-- Ya existe en el proyecto de Supabase (se había creado manualmente desde
-- el panel); esta migración la deja versionada y reproducible para
-- cualquier proyecto nuevo (ej. si alguien arranca Supabase desde cero).

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  username varchar,
  "createdAt" timestamptz not null default now(),
  "isActive" boolean not null default true
);

-- Crea automáticamente la fila en public.users cuando alguien se registra
-- en Supabase Auth. Sin esto, business.userId falla con foreign key
-- violation porque la fila en public.users nunca se crea.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.users (id, username)
  values (new.id, coalesce(new.raw_user_meta_data->>'nombre', new.email))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill: cuentas que ya se registraron antes de que existiera el trigger.
insert into public.users (id, username)
select id, coalesce(raw_user_meta_data->>'nombre', email)
from auth.users
on conflict (id) do nothing;