-- 0013: imágenes de producto (pendiente 7 del contrato, parte de base de datos).
--
-- El emprendedor sube la foto desde el dashboard: el front la sube al bucket product-images con la
-- sesión del usuario y manda la URL resultante en POST/PATCH de productos (campo imageUrl).
-- Esta migración deja listo lo que necesita la base:
--   1) products."imageUrl": columna opcional con la URL pública de la imagen.
--   2) Bucket product-images: público (la URL se ve sin token), máximo 5 MB, solo JPG, PNG y WebP.
--      El bucket ya se creó a mano desde el panel; acá se versiona y, si ya existe, se deja igual.
--   3) Permisos sobre storage.objects: un usuario logueado solo puede subir, ver, reemplazar y borrar
--      archivos dentro de la carpeta de SUS emprendimientos. La carpeta se llama como el id del
--      emprendimiento: <businessId>/<archivo>. Leer la imagen por su URL pública no necesita permiso.
--      Sin estas políticas, nadie (salvo el panel) puede subir desde la app.
--
-- Idempotente: se puede correr más de una vez.

-- 1) Columna de la imagen
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS "imageUrl" text;

COMMENT ON COLUMN public.products."imageUrl" IS
  'URL pública de la imagen del producto (bucket product-images, carpeta = id del emprendimiento).';

-- 2) Bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('product-images', 'product-images', true, 5242880,
        ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE
  SET public = EXCLUDED.public,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 3) Permisos: solo la carpeta de los emprendimientos propios
DROP POLICY IF EXISTS product_images_select_own ON storage.objects;
DROP POLICY IF EXISTS product_images_insert_own ON storage.objects;
DROP POLICY IF EXISTS product_images_update_own ON storage.objects;
DROP POLICY IF EXISTS product_images_delete_own ON storage.objects;

CREATE POLICY product_images_select_own ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1] IN (
      SELECT b.id::text FROM public.business b WHERE b."userId" = (SELECT auth.uid())
    )
  );

CREATE POLICY product_images_insert_own ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1] IN (
      SELECT b.id::text FROM public.business b WHERE b."userId" = (SELECT auth.uid())
    )
  );

CREATE POLICY product_images_update_own ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1] IN (
      SELECT b.id::text FROM public.business b WHERE b."userId" = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1] IN (
      SELECT b.id::text FROM public.business b WHERE b."userId" = (SELECT auth.uid())
    )
  );

CREATE POLICY product_images_delete_own ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1] IN (
      SELECT b.id::text FROM public.business b WHERE b."userId" = (SELECT auth.uid())
    )
  );