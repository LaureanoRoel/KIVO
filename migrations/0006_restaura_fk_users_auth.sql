-- 0006: restaura la FK public.users.id -> auth.users.id.
-- La migración 0004 la definía, pero en la base de desarrollo la tabla se recreó sin ella
-- (quedó solo users_pkey) y se cargó un usuario de relleno sin cuenta de login.
-- Idempotente: si la FK ya existe, no hace nada.
-- Si hay filas en public.users sin cuenta en auth.users, falla con un mensaje claro:
-- en ese caso correr antes seeds/caso_modelo.sql (reasigna el negocio de prueba y borra el relleno).

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.users'::regclass AND conname = 'users_id_fkey'
  ) THEN
    IF EXISTS (
      SELECT 1 FROM public.users u
      WHERE NOT EXISTS (SELECT 1 FROM auth.users a WHERE a.id = u.id)
    ) THEN
      RAISE EXCEPTION 'Hay filas en public.users sin cuenta en auth.users. Correr antes seeds/caso_modelo.sql o limpiarlas a mano.';
    END IF;

    ALTER TABLE public.users
      ADD CONSTRAINT users_id_fkey
      FOREIGN KEY (id) REFERENCES auth.users (id) ON DELETE CASCADE;
  END IF;
END $$;