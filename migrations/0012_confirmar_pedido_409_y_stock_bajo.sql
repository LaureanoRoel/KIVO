-- 0012: dos cambios en las funciones de pedidos (contrato: filas 9 y 17).
--
-- 1) confirmar_pedido revisa el stock ANTES de descontar. Si alguna variante con trackStock no alcanza
--    (sumando las líneas repetidas del mismo pedido), no cambia nada y falla con SQLSTATE 'PT409':
--      message = 'No hay stock suficiente'
--      detail  = [{"variantId":"…","requested":5,"available":2}]   (texto JSON)
--    Si el pedido no está en PENDING, falla igual con 'PT409' y el mensaje
--    'El pedido está en X y no se puede confirmar'.
--    Hoy esos casos terminan en un 500 sin detalle (falla el CHECK de stock o el estado).
--    Con PostgREST el código 'PT409' devuelve además HTTP 409. El backend lee error.code y error.details
--    y responde 409 con { error, shortages }.
--    El resto no cambia: descuenta solo variantes con trackStock = true, una fila de historial
--    SALE por línea, pedido a IN_PROGRESS.
--    Las variantes se bloquean (FOR UPDATE) siempre en el mismo orden, para que dos confirmaciones
--    simultáneas no se traben entre sí ni descuenten stock que ya no está.
--
-- 2) fn_items_bajo_stock usa el criterio del resto del sistema: stock bajo = stock <= minimumStock
--    (antes: stock < minimumStock, y una variante que quedaba justo en el mínimo no avisaba).
--    Mismas columnas de salida, así que el backend la sigue leyendo igual.
--
-- Las dos siguen siendo SECURITY INVOKER (aplican la RLS de quien llama) y quedan con search_path fijo.
-- CREATE OR REPLACE conserva los permisos; igual se vuelven a dejar explícitos al final (solo authenticated).
-- Parte de la definición de la migración 0003 (confirmar_pedido) y 0002 (fn_items_bajo_stock).
-- Idempotente: se puede correr más de una vez.

CREATE OR REPLACE FUNCTION public.confirmar_pedido(p_order_id uuid)
RETURNS orders
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_order orders%ROWTYPE;
  v_item record;
  v_shortages jsonb;
BEGIN
  SELECT * INTO v_order FROM orders WHERE id = p_order_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pedido % no encontrado', p_order_id;
  END IF;

  IF v_order.status <> 'PENDING' THEN
    RAISE EXCEPTION 'El pedido está en % y no se puede confirmar', v_order.status
      USING ERRCODE = 'PT409';
  END IF;

  -- Bloquea las variantes con control de stock, siempre en el mismo orden (id).
  PERFORM 1
  FROM "productVariants" pv
  WHERE pv."trackStock" = true
    AND pv.id IN (SELECT od."productVariantId" FROM "orderDetail" od WHERE od."orderId" = p_order_id)
  ORDER BY pv.id
  FOR UPDATE;

  -- Variantes a las que no les alcanza el stock (suma las líneas repetidas de una misma variante).
  SELECT jsonb_agg(
           jsonb_build_object('variantId', t.id, 'requested', t.requested, 'available', t.stock)
           ORDER BY t.id
         )
    INTO v_shortages
  FROM (
    SELECT pv.id, pv.stock, SUM(od.quantity) AS requested
    FROM "orderDetail" od
    JOIN "productVariants" pv ON pv.id = od."productVariantId"
    WHERE od."orderId" = p_order_id
      AND pv."trackStock" = true
    GROUP BY pv.id, pv.stock
    HAVING SUM(od.quantity) > pv.stock
  ) t;

  IF v_shortages IS NOT NULL THEN
    RAISE EXCEPTION 'No hay stock suficiente'
      USING ERRCODE = 'PT409', DETAIL = v_shortages::text;
  END IF;

  FOR v_item IN
    SELECT od."productVariantId" AS product_variant_id, od.quantity
    FROM "orderDetail" od
    JOIN "productVariants" pv ON pv.id = od."productVariantId"
    WHERE od."orderId" = p_order_id
      AND pv."trackStock" = true
  LOOP
    UPDATE "productVariants"
      SET stock = stock - v_item.quantity
      WHERE id = v_item.product_variant_id;

    INSERT INTO "stockHistory" ("productVariantId", quantity, type)
    VALUES (v_item.product_variant_id, -v_item.quantity, 'SALE');
  END LOOP;

  UPDATE orders
    SET status = 'IN_PROGRESS'
    WHERE id = p_order_id
    RETURNING * INTO v_order;

  RETURN v_order;
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_items_bajo_stock(p_order_id uuid)
RETURNS TABLE (
  product_variant_id uuid,
  variant_name varchar,
  stock_actual integer,
  stock_minimo integer
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT pv.id, pv."name" AS variant_name, pv.stock AS stock_actual,
         pv."minimumStock" AS stock_minimo
  FROM "orderDetail" od
  JOIN "productVariants" pv ON pv.id = od."productVariantId"
  WHERE od."orderId" = p_order_id
    AND pv."trackStock" = true
    AND pv.stock <= pv."minimumStock";
$$;

REVOKE ALL ON FUNCTION public.confirmar_pedido(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirmar_pedido(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.fn_items_bajo_stock(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_items_bajo_stock(uuid) TO authenticated;