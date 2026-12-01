-- Seed del Caso Modelo para QA.
-- Deja el negocio de prueba "Moda Urbana VIP" (con la Campera Frisa y su stock bajo en XL)
-- asignado a la cuenta de QA y le agrega 2 clientes de ejemplo (datos ficticios).
-- Se aplica a mano en el SQL Editor DESPUÉS de crear la cuenta de QA en Supabase
-- (Authentication > Users, con Auto Confirm) y ANTES de la migración 0006.
-- Reemplazar EMAIL_DE_QA por el email real. Se puede correr más de una vez.

DO $$
DECLARE
  v_qa uuid;
  v_business constant uuid := '11111111-1111-1111-1111-111111111111';
BEGIN
  SELECT id INTO v_qa FROM auth.users WHERE email = 'EMAIL_DE_QA';
  IF v_qa IS NULL THEN
    RAISE EXCEPTION 'No existe una cuenta con ese email en auth.users';
  END IF;

  -- La fila en public.users normalmente la crea el trigger on_auth_user_created.
  INSERT INTO public.users (id, username)
  SELECT id, split_part(email, '@', 1) FROM auth.users WHERE id = v_qa
  ON CONFLICT (id) DO NOTHING;

  UPDATE business SET "userId" = v_qa WHERE id = v_business;

  -- Borra el usuario de relleno que no tiene cuenta de login ni negocios.
  DELETE FROM public.users u
  WHERE u.id = '55555555-5555-5555-5555-555555555555'
    AND NOT EXISTS (SELECT 1 FROM auth.users a WHERE a.id = u.id)
    AND NOT EXISTS (SELECT 1 FROM business b WHERE b."userId" = u.id);

  -- Clientes de ejemplo: uno de feria y uno con domicilio (datos ficticios).
  INSERT INTO clients ("businessId", name, "phoneNumber", address, notes) VALUES
    (v_business, 'Camila Ríos', '5491155550101', NULL, 'Cliente de feria: retira en el puesto'),
    (v_business, 'Martín Gómez', '5491155550102', 'Av. Corrientes 1234, CABA', 'Entrega a domicilio')
  ON CONFLICT ("businessId", "phoneNumber") DO NOTHING;
END $$;