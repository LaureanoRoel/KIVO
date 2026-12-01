-- 0007: versiona las 9 vistas de KPIs que Data creó directo en Supabase y cierra su acceso.
-- Antes: corrían con permisos del dueño (se saltaban la RLS) y el rol anon podía leerlas,
--        o sea que cualquiera con la anon key veía los KPIs de todos los negocios.
-- Ahora: security_invoker = true (aplican la RLS del usuario que consulta, que ve solo su
--        emprendimiento), sin acceso para anon y SELECT solo para usuarios logueados.
-- Idempotente: CREATE OR REPLACE VIEW y los permisos se pueden repetir.

CREATE OR REPLACE VIEW view_daily_operation_dashboard AS
SELECT "businessId" AS business_id,
  (count(id) FILTER (WHERE status = 'PENDING' AND date("createdAt") = CURRENT_DATE))::integer AS pending_orders,
  (count(id) FILTER (WHERE status = 'IN_PROGRESS' AND date("createdAt") = CURRENT_DATE))::integer AS in_progress_orders,
  (count(id) FILTER (WHERE status = 'COMPLETED' AND date("createdAt") = CURRENT_DATE))::integer AS completed_orders,
  (COALESCE(sum(total) FILTER (WHERE status IN ('COMPLETED', 'DELIVERED') AND date("createdAt") = CURRENT_DATE), 0))::numeric(10,2) AS completed_revenue,
  (COALESCE(sum(total) FILTER (WHERE "purchaseStatus" = 'PAID' AND date("createdAt") = CURRENT_DATE), 0))::numeric(10,2) AS total_collected_today,
  CASE
    WHEN count(id) FILTER (WHERE date("createdAt") = CURRENT_DATE) = 0 THEN 100::numeric
    ELSE round(
      (count(id) FILTER (WHERE status IN ('COMPLETED', 'DELIVERED', 'IN_PROGRESS') AND date("createdAt") = CURRENT_DATE))::numeric
      / (count(id) FILTER (WHERE date("createdAt") = CURRENT_DATE))::numeric * 100, 2)
  END AS daily_fulfillment_rate
FROM orders
GROUP BY "businessId";

CREATE OR REPLACE VIEW view_kpi_order_funnel_by_origin AS
SELECT "businessId" AS business_id,
  origin AS canal_origen,
  (count(id) FILTER (WHERE status = 'PENDING'))::integer AS pedidos_pendientes,
  (count(id) FILTER (WHERE status IN ('COMPLETED', 'DELIVERED')))::integer AS pedidos_exitosos,
  (count(id) FILTER (WHERE status = 'CANCELLED'))::integer AS pedidos_cancelados,
  (count(id))::integer AS total_pedidos
FROM orders
GROUP BY "businessId", origin;

CREATE OR REPLACE VIEW view_kpi_top_categories_sales AS
SELECT o."businessId" AS business_id,
  COALESCE(p.category::text, 'SIN CATEGORIA') AS categoria,
  sum(od.quantity) AS unidades_totales_vendidas,
  (sum(od.quantity::numeric * od."unitPrice"))::numeric(10,2) AS facturacion_total_rubro
FROM "orderDetail" od
JOIN "productVariants" vp ON od."productVariantId" = vp.id
JOIN products p ON vp."productId" = p.id
JOIN orders o ON od."orderId" = o.id
WHERE o.status <> 'CANCELLED'
GROUP BY o."businessId", p.category
ORDER BY sum(od.quantity) DESC;

CREATE OR REPLACE VIEW kpi_critical_stock AS
SELECT p."businessId" AS business_id,
  p.name AS product_name,
  vp.name AS variant_name,
  vp.sku,
  vp.stock AS stock_actual,
  vp."minimumStock" AS stock_minimo,
  (vp."minimumStock" - vp.stock) AS units_missing
FROM "productVariants" vp
JOIN products p ON vp."productId" = p.id
WHERE vp.stock <= vp."minimumStock" AND vp."trackStock" = true AND vp."isActive" = true;

CREATE OR REPLACE VIEW kpi_orders_by_origin AS
SELECT "businessId" AS business_id,
  origin,
  (count(id))::integer AS total_orders
FROM orders
WHERE status <> 'CANCELLED'
GROUP BY "businessId", origin;

CREATE OR REPLACE VIEW view_kpi_critical_replenishment AS
SELECT p."businessId" AS business_id,
  p.name AS product_name,
  vp.name AS variant_name,
  vp.sku,
  vp.stock AS stock_actual,
  vp."minimumStock" AS stock_minimo,
  (vp.stock - vp."minimumStock") AS units_to_minimum
FROM "productVariants" vp
JOIN products p ON vp."productId" = p.id
WHERE vp."trackStock" = true AND vp."isActive" = true
ORDER BY (vp.stock - vp."minimumStock");

CREATE OR REPLACE VIEW view_kpi_reorder_alerts AS
SELECT p."businessId" AS business_id,
  p.name AS product_name,
  vp.name AS variant_name,
  vp.sku,
  vp.stock AS stock_actual,
  vp."minimumStock" AS stock_minimo,
  (ceil(vp."minimumStock"::numeric * 1.20))::integer AS reorder_point_trigger,
  CASE
    WHEN vp.stock <= vp."minimumStock" THEN 'CRITICAL (RED)'::text
    WHEN vp.stock::numeric <= ceil(vp."minimumStock"::numeric * 1.20) THEN 'WARNING (YELLOW)'::text
    ELSE 'SAFE (GREEN)'::text
  END AS stock_status
FROM "productVariants" vp
JOIN products p ON vp."productId" = p.id
WHERE vp."trackStock" = true AND vp."isActive" = true;

CREATE OR REPLACE VIEW view_kpi_monthly_volume_by_origin AS
SELECT "businessId" AS business_id,
  to_char("createdAt", 'YYYY-MM') AS mes_operativo,
  origin AS canal_origen,
  (count(id))::integer AS cantidad_ventas_exitosas
FROM orders
WHERE status <> 'CANCELLED'
GROUP BY "businessId", to_char("createdAt", 'YYYY-MM'), origin
ORDER BY to_char("createdAt", 'YYYY-MM') DESC, (count(id))::integer DESC;

CREATE OR REPLACE VIEW view_kpi_monthly_revenue_evolution AS
SELECT "businessId" AS business_id,
  to_char("createdAt", 'YYYY-MM') AS mes_operativo,
  (sum(total))::numeric(10,2) AS ingresos_totales_mes,
  (count(id))::integer AS cantidad_pedidos_totales,
  (round(avg(total), 2))::numeric(10,2) AS ticket_promedio_mes
FROM orders
WHERE status <> 'CANCELLED'
GROUP BY "businessId", to_char("createdAt", 'YYYY-MM')
ORDER BY to_char("createdAt", 'YYYY-MM') DESC;

-- Seguridad: aplicar la RLS de quien consulta y cerrar el acceso anónimo.
DO $$
DECLARE
  v text;
BEGIN
  FOREACH v IN ARRAY ARRAY[
    'view_daily_operation_dashboard',
    'view_kpi_order_funnel_by_origin',
    'view_kpi_top_categories_sales',
    'kpi_critical_stock',
    'kpi_orders_by_origin',
    'view_kpi_critical_replenishment',
    'view_kpi_reorder_alerts',
    'view_kpi_monthly_volume_by_origin',
    'view_kpi_monthly_revenue_evolution'
  ] LOOP
    EXECUTE format('ALTER VIEW public.%I SET (security_invoker = true)', v);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon', v);
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', v);
  END LOOP;
END $$;