-- 0008: restringe quién puede ejecutar las funciones de public desde la API (PostgREST /rpc).
-- Por defecto PostgreSQL da EXECUTE a PUBLIC, y Supabase además lo da a anon y authenticated,
-- así que cualquiera con la anon key podía llamarlas. Varias son SECURITY DEFINER
-- (restock_product_variant, get_kpi_*) y corren con permisos del dueño, saltándose la RLS.
--
-- Esta migración es solo contención, no cambia lo que hacen las funciones:
--   Grupo A (las usa la app o el backend): solo usuarios logueados (authenticated).
--   Grupo B (solo las ejecuta un trigger): nadie desde la API; los triggers siguen funcionando.
-- Falta una revisión aparte: que restock_product_variant y get_kpi_* validen que el usuario
-- sea dueño del negocio que reciben como parámetro (hoy un usuario logueado podría pasar el id de otro).
-- Idempotente: se puede correr más de una vez.

DO $$
DECLARE
  f record;
BEGIN
  -- Grupo A
  FOR f IN
    SELECT p.oid::regprocedure::text AS firma
    FROM pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace
      AND p.proname = ANY (ARRAY[
        'confirmar_pedido', 'cancelar_pedido', 'fn_items_bajo_stock', 'restock_product_variant',
        'get_kpi_financial_summary', 'get_kpi_inventory_turnover', 'get_kpi_order_processing_time',
        'get_kpi_top_categories', 'get_kpi_top_products', 'get_kpi_top_variant_mix'
      ])
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', f.firma);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f.firma);
  END LOOP;

  -- Grupo B (funciones de trigger)
  FOR f IN
    SELECT p.oid::regprocedure::text AS firma
    FROM pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace
      AND p.proname = ANY (ARRAY[
        'check_max_business_per_user', 'check_order_client_same_business',
        'fn_log_order_status_change', 'fn_log_order_updates', 'handle_new_user'
      ])
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.firma);
  END LOOP;
END $$;