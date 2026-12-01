-- 0010: versiona las funciones get_kpi_* (incluida get_kpi_top_variant_mix) y restock_product_variant
-- que Data creó directo en Supabase (archivos "SQL GETKPIS.txt" y "restock_product_variant.txt",
-- Discord 6/11) y cierra la revisión
-- que dejó pendiente la 0008.
--
-- El problema: eran SECURITY DEFINER (corren con permisos del dueño y se saltan la RLS) y reciben el
-- negocio o la variante por parámetro sin comprobar que sean del usuario que llama. Un usuario logueado
-- podía pedir los KPIs de otro negocio o sumar stock a una variante ajena.
-- La solución: SECURITY INVOKER. La función corre con los permisos de quien la llama y aplican las
-- políticas RLS que ya existen (orders, orderDetail, productVariants, products, stockHistory,
-- systemLogs). Para el dueño el resultado es el mismo; si pasa el id de otro negocio, no ve nada.
-- Desde el SQL Editor (rol postgres) siguen funcionando igual que antes.
--
-- Ajustes además de la seguridad:
--   * SET search_path = public en todas.
--   * restock_product_variant: rechaza cantidad nula y avisa si la variante no existe o no es del usuario
--     (antes seguía y fallaba más adelante en el historial). Se corrige el texto con caracteres rotos
--     ("estanterÃa").
--   * La lógica de los KPIs no cambia: mismos filtros, mismas columnas, mismos nombres.
-- Las vistas kpi_critical_stock y kpi_orders_by_origin de ese archivo ya están en la 0007.
-- Idempotente: se puede correr más de una vez.

-- 1. Top de productos por rango de fechas
CREATE OR REPLACE FUNCTION public.get_kpi_top_products(
    p_business_id UUID,
    p_start_date TIMESTAMPTZ,
    p_end_date TIMESTAMPTZ,
    p_limit INTEGER DEFAULT 5
)
RETURNS TABLE (
    variant_id UUID,
    product_name VARCHAR,
    variant_name VARCHAR,
    brand_name TEXT,
    units_sold BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        vp.id AS variant_id,
        p.name AS product_name,
        vp.name AS variant_name,
        vp.brand AS brand_name,
        SUM(od.quantity)::BIGINT AS units_sold
    FROM public."orderDetail" od
    JOIN public."productVariants" vp ON od."productVariantId" = vp.id
    JOIN public.products p ON vp."productId" = p.id
    JOIN public.orders o ON od."orderId" = o.id
    WHERE o."businessId" = p_business_id
      AND o.status != 'CANCELLED'
      AND o."createdAt" BETWEEN p_start_date AND p_end_date
    GROUP BY vp.id, p.name, vp.name, vp.brand
    ORDER BY units_sold DESC
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql SECURITY INVOKER SET search_path = public;

-- 2. Categoría más vendida por intervalo
CREATE OR REPLACE FUNCTION public.get_kpi_top_categories(
    p_business_id UUID,
    p_start_date TIMESTAMPTZ,
    p_end_date TIMESTAMPTZ
)
RETURNS TABLE (
    category_name TEXT,
    units_sold BIGINT,
    total_sales_revenue NUMERIC
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        COALESCE(p.category::TEXT, 'SIN CATEGORIA') AS category_name,
        SUM(od.quantity)::BIGINT AS units_sold,
        SUM(od.quantity * od."unitPrice")::NUMERIC(10,2) AS total_sales_revenue
    FROM public."orderDetail" od
    JOIN public."productVariants" vp ON od."productVariantId" = vp.id
    JOIN public.products p ON vp."productId" = p.id
    JOIN public.orders o ON od."orderId" = o.id
    WHERE o."businessId" = p_business_id
      AND o.status != 'CANCELLED'
      AND o."createdAt" BETWEEN p_start_date AND p_end_date
    GROUP BY p.category
    ORDER BY units_sold DESC;
END;
$$ LANGUAGE plpgsql SECURITY INVOKER SET search_path = public;

-- 3. Resumen financiero y operativo
CREATE OR REPLACE FUNCTION public.get_kpi_financial_summary(
    p_business_id UUID,
    p_start_date TIMESTAMPTZ,
    p_end_date TIMESTAMPTZ
)
RETURNS TABLE (
    total_revenue NUMERIC,
    items_sold BIGINT,
    orders_count BIGINT,
    average_ticket NUMERIC
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        COALESCE(SUM(o.total), 0)::NUMERIC(10,2) AS total_revenue,
        COALESCE(SUM(od.quantity), 0)::BIGINT AS items_sold,
        COUNT(DISTINCT o.id)::BIGINT AS orders_count,
        CASE
            WHEN COUNT(DISTINCT o.id) = 0 THEN 0
            ELSE ROUND(COALESCE(SUM(o.total), 0) / COUNT(DISTINCT o.id), 2)
        END::NUMERIC(10,2) AS average_ticket
    FROM public.orders o
    LEFT JOIN public."orderDetail" od ON o.id = od."orderId"
    WHERE o."businessId" = p_business_id
      AND o.status != 'CANCELLED'
      AND o."createdAt" BETWEEN p_start_date AND p_end_date;
END;
$$ LANGUAGE plpgsql SECURITY INVOKER SET search_path = public;

-- 4. Tiempo de procesamiento de pedidos (lee systemLogs: ver 0009)
CREATE OR REPLACE FUNCTION public.get_kpi_order_processing_time(
    p_business_id UUID
)
RETURNS TABLE (
    numero_pedido INT,
    horas_totales_numerico NUMERIC,
    tiempo_desglosado_texto TEXT
) AS $$
BEGIN
    RETURN QUERY
    WITH logs_procesados AS (
        SELECT DISTINCT ON ("entityId") "entityId", "changedAt" AS inicio
        FROM public."systemLogs"
        WHERE "businessId" = p_business_id AND entity = 'ORDER_STATUS' AND "newValue" = 'IN_PROGRESS'
        ORDER BY "entityId", "changedAt" DESC
    ),
    logs_finalizados AS (
        SELECT DISTINCT ON ("entityId") "entityId", "changedAt" AS fin
        FROM public."systemLogs"
        WHERE "businessId" = p_business_id AND entity = 'ORDER_STATUS' AND "newValue" = 'COMPLETED'
        ORDER BY "entityId", "changedAt" DESC
    )
    SELECT
        o."orderNumber" AS numero_pedido,
        ROUND(EXTRACT(EPOCH FROM (f.fin - i.inicio)) / 3600, 2)::NUMERIC AS horas_totales_numerico,
        CASE
            WHEN (f.fin - i.inicio) >= INTERVAL '24 hours' THEN
                CONCAT(
                    EXTRACT(DAY FROM (f.fin - i.inicio))::TEXT, 'd ',
                    EXTRACT(HOUR FROM (f.fin - i.inicio))::TEXT, 'h ',
                    EXTRACT(MINUTE FROM (f.fin - i.inicio))::TEXT, 'm'
                )
            ELSE
                CONCAT(
                    EXTRACT(HOUR FROM (f.fin - i.inicio))::TEXT, 'h ',
                    EXTRACT(MINUTE FROM (f.fin - i.inicio))::TEXT, 'm'
                )
        END AS tiempo_desglosado_texto
    FROM logs_procesados i
    JOIN logs_finalizados f ON i."entityId" = f."entityId"
    JOIN public.orders o ON i."entityId" = o.id
    ORDER BY horas_totales_numerico DESC;
END;
$$ LANGUAGE plpgsql SECURITY INVOKER SET search_path = public;

-- 5. Rotación de inventario
CREATE OR REPLACE FUNCTION public.get_kpi_inventory_turnover(
    p_business_id UUID,
    p_start_date TIMESTAMPTZ,
    p_end_date TIMESTAMPTZ
)
RETURNS TABLE (
    product_name VARCHAR,
    variant_name VARCHAR,
    sku CHARACTER VARYING,
    units_sold BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        p.name AS product_name,
        vp.name AS variant_name,
        vp.sku,
        COALESCE(SUM(od.quantity), 0)::BIGINT AS units_sold
    FROM public."productVariants" vp
    JOIN public.products p ON vp."productId" = p.id
    LEFT JOIN public."orderDetail" od ON od."productVariantId" = vp.id
    LEFT JOIN public.orders o ON od."orderId" = o.id AND o.status != 'CANCELLED' AND o."createdAt" BETWEEN p_start_date AND p_end_date
    WHERE p."businessId" = p_business_id AND vp."isActive" = true
    GROUP BY p.name, vp.name, vp.sku
    ORDER BY units_sold DESC;
END;
$$ LANGUAGE plpgsql SECURITY INVOKER SET search_path = public;

-- 6. Reposición de stock de una variante
CREATE OR REPLACE FUNCTION public.restock_product_variant(
    p_variant_id UUID,
    p_quantity INTEGER
)
RETURNS public."productVariants" AS $$
DECLARE
    v_variant public."productVariants"%ROWTYPE;
BEGIN
    -- 1. La cantidad tiene que ser positiva
    IF p_quantity IS NULL OR p_quantity <= 0 THEN
        RAISE EXCEPTION 'Restock quantity must be greater than zero';
    END IF;

    -- 2. Suma al stock (el UPDATE bloquea la fila). Con RLS solo encuentra variantes del usuario.
    UPDATE public."productVariants"
    SET stock = stock + p_quantity
    WHERE id = p_variant_id
    RETURNING * INTO v_variant;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Product variant not found';
    END IF;

    -- 3. Deja el rastro en el historial con el tipo 'RESTOCK'
    INSERT INTO public."stockHistory" ("productVariantId", quantity, type)
    VALUES (p_variant_id, p_quantity, 'RESTOCK');

    RETURN v_variant;
END;
$$ LANGUAGE plpgsql SECURITY INVOKER SET search_path = public;

-- 7. Mix de variantes más vendidas (talle/peso + color/molienda/fragancia).
-- No venía en "SQL GETKPIS.txt": se tomó de la definición que tenía la base el 17/11.
-- Era SECURITY DEFINER sin comprobar el negocio, igual que las otras.
CREATE OR REPLACE FUNCTION public.get_kpi_top_variant_mix(
    p_business_id UUID,
    p_limit INTEGER DEFAULT 5
)
RETURNS TABLE (
    product_base_name CHARACTER VARYING,
    caracteristica_principal TEXT,
    detalle_estilo TEXT,
    unidades_vendidas BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        p.name AS product_base_name,
        COALESCE(vp.attributes->>'size', vp.attributes->>'weight', 'N/A')::TEXT AS caracteristica_principal,
        COALESCE(vp.attributes->>'color', vp.attributes->>'grind', vp.attributes->>'fragrance', 'Universal')::TEXT AS detalle_estilo,
        SUM(od.quantity)::BIGINT AS unidades_vendidas
    FROM public."orderDetail" od
    JOIN public."productVariants" vp ON od."productVariantId" = vp.id
    JOIN public.products p ON vp."productId" = p.id
    JOIN public.orders o ON od."orderId" = o.id
    WHERE o."businessId" = p_business_id
      AND o.status != 'CANCELLED'
    GROUP BY p.name, vp.attributes->>'size', vp.attributes->>'weight', vp.attributes->>'color', vp.attributes->>'grind', vp.attributes->>'fragrance'
    ORDER BY unidades_vendidas DESC
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql SECURITY INVOKER SET search_path = public;

-- Permisos: solo usuarios logueados (mismo criterio que la 0008; se repite acá para que una base
-- armada desde cero con las migraciones quede igual de cerrada).
REVOKE ALL ON FUNCTION public.get_kpi_top_products(UUID, TIMESTAMPTZ, TIMESTAMPTZ, INTEGER) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_kpi_top_categories(UUID, TIMESTAMPTZ, TIMESTAMPTZ) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_kpi_financial_summary(UUID, TIMESTAMPTZ, TIMESTAMPTZ) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_kpi_order_processing_time(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_kpi_inventory_turnover(UUID, TIMESTAMPTZ, TIMESTAMPTZ) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.restock_product_variant(UUID, INTEGER) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_kpi_top_variant_mix(UUID, INTEGER) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.get_kpi_top_products(UUID, TIMESTAMPTZ, TIMESTAMPTZ, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_kpi_top_categories(UUID, TIMESTAMPTZ, TIMESTAMPTZ) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_kpi_financial_summary(UUID, TIMESTAMPTZ, TIMESTAMPTZ) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_kpi_order_processing_time(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_kpi_inventory_turnover(UUID, TIMESTAMPTZ, TIMESTAMPTZ) TO authenticated;
GRANT EXECUTE ON FUNCTION public.restock_product_variant(UUID, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_kpi_top_variant_mix(UUID, INTEGER) TO authenticated;