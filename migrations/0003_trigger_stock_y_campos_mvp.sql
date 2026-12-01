-- ============================================================================
-- Migración 0003:Repara trigger roto de Gian + agrega campos MVP faltantes
-- Basado en el schema REAL confirmado por introspección (14/10/2026):
-- Las tablas business, clients, "orderDetail", orders, "productVariants",
-- products, "stockHistory", users, "whatsappConfig" ya existen en inglés.
-- Esta migración NO renombra tablas: solo agrega columnas/funciones/reparaciones.
-- ============================================================================
--
-- ADVERTENCIA: Varias tablas y columnas se crearon con letras mayúsculas
-- ("orderDetail", "productVariants", "stockHistory", "whatsappConfig",
-- "userId", "businessId", "clientsId", "productVariantId", "orderId").
-- En Postgres, identificadores con mayúsculas SOLO se respetan si van entre
-- comillas dobles. Si en algún lado de este archivo (o código nuevo)
-- escribís orderDetail SIN comillas, Postgres busca "orderdetail" (minúscula)
-- y tira "relation does not exist". Todo lo que tiene mayúsculas abajo va
-- entre comillas dobles. NO saquen las comillas.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1) Sacar el trigger roto de Gian
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS fn_automatizar_inventario_pedido() CASCADE;

-- ----------------------------------------------------------------------------
-- 2) Bandera de control de stock por variante (trackStock)
-- ----------------------------------------------------------------------------
ALTER TABLE "productVariants"
  ADD COLUMN IF NOT EXISTS "trackStock" boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN "productVariants"."trackStock" IS
  'Si es false, esta variante no lleva control real de stock (ej: productos a pedido como tortas).
   No dispara alertas de stock bajo ni bloquea ventas.';

-- El CHECK original (stock >= 0) bloquea ventas sin stock disponible incluso
-- para variantes a pedido. Reemplazar para permitir negativo solo cuando
-- trackStock = false.
ALTER TABLE "productVariants" DROP CONSTRAINT "productVariants_stock_check";
ALTER TABLE "productVariants"
  ADD CONSTRAINT "productVariants_stock_check"
  CHECK (stock >= 0 OR "trackStock" = false);

-- ----------------------------------------------------------------------------
-- 3) confirmar_pedido: descuenta stock SOLO para variantes trackeadas (trackStock=true)
-- Variantes con trackStock=false (a pedido) no afectan el inventario.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION confirmar_pedido(p_order_id uuid)
RETURNS orders
LANGUAGE plpgsql
AS $$
DECLARE
  v_order orders%ROWTYPE;
  v_item record;
  v_track_stock boolean;
BEGIN
  SELECT * INTO v_order FROM orders WHERE id = p_order_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pedido % no encontrado', p_order_id;
  END IF;

  IF v_order.status <> 'PENDING' THEN
    RAISE EXCEPTION 'El pedido no está en estado PENDING';
  END IF;

  FOR v_item IN
    SELECT od."productVariantId" AS product_variant_id, od.quantity
    FROM "orderDetail" od
    WHERE od."orderId" = p_order_id
  LOOP
    -- Solo descontar stock si trackStock=true. Las variantes a pedido
    -- (trackStock=false) no afectan el inventario.
    SELECT "trackStock" INTO v_track_stock
    FROM "productVariants"
    WHERE id = v_item.product_variant_id
    FOR UPDATE;

    IF v_track_stock THEN
      UPDATE "productVariants"
        SET stock = stock - v_item.quantity
        WHERE id = v_item.product_variant_id;

      INSERT INTO "stockHistory" ("productVariantId", quantity, type)
      VALUES (v_item.product_variant_id, -v_item.quantity, 'SALE');
    END IF;
  END LOOP;

  UPDATE orders
    SET status = 'IN_PROGRESS'
    WHERE id = p_order_id
    RETURNING * INTO v_order;

  RETURN v_order;
END;
$$;

-- ----------------------------------------------------------------------------
-- 4) cancelar_pedido: restituye stock SOLO si ya había sido descontado
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION cancelar_pedido(p_order_id uuid)
RETURNS orders
LANGUAGE plpgsql
AS $$
DECLARE
  v_order orders%ROWTYPE;
  v_item record;
  v_track_stock boolean;
BEGIN
  SELECT * INTO v_order FROM orders WHERE id = p_order_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pedido % no encontrado', p_order_id;
  END IF;

  IF v_order.status IN ('DELIVERED', 'CANCELLED') THEN
    RAISE EXCEPTION 'No se puede cancelar un pedido en estado %', v_order.status;
  END IF;

  -- Solo restituir stock si ya se había descontado (confirmar_pedido se ejecutó):
  -- ocurre en IN_PROGRESS y COMPLETED. Desde PENDING no hace falta.
  -- Solo restituir para variantas trackeadas (trackStock=true).
  IF v_order.status IN ('IN_PROGRESS', 'COMPLETED') THEN
    FOR v_item IN
      SELECT od."productVariantId" AS product_variant_id, od.quantity
      FROM "orderDetail" od
      WHERE od."orderId" = p_order_id
    LOOP
      -- Solo restituir stock para variantas trackeadas
      SELECT "trackStock" INTO v_track_stock
      FROM "productVariants"
      WHERE id = v_item.product_variant_id;

      IF v_track_stock THEN
        UPDATE "productVariants"
          SET stock = stock + v_item.quantity
          WHERE id = v_item.product_variant_id;

        INSERT INTO "stockHistory" ("productVariantId", quantity, type)
        VALUES (v_item.product_variant_id, v_item.quantity, 'RETURN');
      END IF;
    END LOOP;
  END IF;

  UPDATE orders SET status = 'CANCELLED' WHERE id = p_order_id
  RETURNING * INTO v_order;

  RETURN v_order;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5) fn_items_bajo_stock → definida en 0002_fix_column_casing.sql
-- (usa "minimumStock" con comillas dobles, después del rename de columnas)
-- ----------------------------------------------------------------------------

-- ----------------------------------------------------------------------------
-- 6) Multi-emprendimiento: límite de 3 por usuario (resguardo de aplicación)
-- ----------------------------------------------------------------------------
-- business no tiene UNIQUE en "userId" (confirmado por introspección), así que
-- esto es puramente aditivo, no hay restricción existente que quitar.
CREATE OR REPLACE FUNCTION check_max_business_per_user()
RETURNS TRIGGER AS $$
BEGIN
  IF (SELECT COUNT(*) FROM business WHERE "userId" = NEW."userId") >= 3 THEN
    RAISE EXCEPTION 'Un usuario no puede tener más de 3 emprendimientos';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_max_business_per_user ON business;
CREATE TRIGGER trg_max_business_per_user
  BEFORE INSERT ON business
  FOR EACH ROW EXECUTE FUNCTION check_max_business_per_user();

-- ----------------------------------------------------------------------------
-- 7) Campos de configuración de business (#17)
-- ----------------------------------------------------------------------------
ALTER TABLE business
  ADD COLUMN IF NOT EXISTS whatsapp           varchar(20),
  ADD COLUMN IF NOT EXISTS "deliveryModes"    text[] NOT NULL DEFAULT '{}', -- subconjunto de {retiro, envio}
  ADD COLUMN IF NOT EXISTS "logoUrl"          text,
  ADD COLUMN IF NOT EXISTS "greetingMessage"  text NOT NULL DEFAULT '';

-- ----------------------------------------------------------------------------
-- 8) Campos MVP de clients (#51)
-- ----------------------------------------------------------------------------
ALTER TABLE clients
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS notes   text;

-- ----------------------------------------------------------------------------
-- 9) Campos MVP de orders + whatsapp_message_id (idempotencia webhook)
-- ----------------------------------------------------------------------------
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS "whatsappMessageId" text,
  ADD COLUMN IF NOT EXISTS "orderNumber"       integer GENERATED BY DEFAULT AS IDENTITY,
  ADD COLUMN IF NOT EXISTS "deliveryMode"      text CHECK ("deliveryMode" IN ('retiro', 'envio')),
  ADD COLUMN IF NOT EXISTS "expectedDate"      timestamptz,
  ADD COLUMN IF NOT EXISTS address             text,
  ADD COLUMN IF NOT EXISTS notes               text;

CREATE UNIQUE INDEX IF NOT EXISTS orders_whatsapp_message_id_key
  ON orders ("whatsappMessageId")
  WHERE "whatsappMessageId" IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 10) Pedidos anónimos: "clientsId" pasa a NULLABLE
-- ----------------------------------------------------------------------------
ALTER TABLE orders ALTER COLUMN "clientsId" DROP NOT NULL;

-- ----------------------------------------------------------------------------
-- 11) Validación cruza: cliente y pedido del mismo emprendimiento (gap de seguridad multi-tenant)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION check_order_client_same_business()
RETURNS TRIGGER AS $$
DECLARE
  v_client_business_id uuid;
BEGIN
  IF NEW."clientsId" IS NULL THEN
    RETURN NEW; -- pedido anónimo, no hay nada que validar
  END IF;

  SELECT "businessId" INTO v_client_business_id
  FROM clients
  WHERE id = NEW."clientsId";

  IF v_client_business_id IS DISTINCT FROM NEW."businessId" THEN
    RAISE EXCEPTION 'El cliente % no pertenece al emprendimiento %', NEW."clientsId", NEW."businessId";
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_check_order_client_same_business ON orders;
CREATE TRIGGER trg_check_order_client_same_business
  BEFORE INSERT OR UPDATE OF "clientsId", "businessId" ON orders
  FOR EACH ROW EXECUTE FUNCTION check_order_client_same_business();

-- ----------------------------------------------------------------------------
-- 12) Evitar clientes duplicados dentro del mismo emprendimiento
-- ----------------------------------------------------------------------------
-- UNIQUE por (businessId, phoneNumber) combinados, no por teléfono solo.
-- El mismo teléfono puede existir en dos emprendimientos (filas independientes),
-- pero no dos veces DENTRO del mismo.
-- Si hay datos duplicados existentes, consultar antes de aplicar:
--   SELECT "businessId", "phoneNumber", COUNT(*)
--   FROM clients GROUP BY "businessId", "phoneNumber" HAVING COUNT(*) > 1;
-- Resolver duplicados antes de aplicar el constraint.

-- Si el constraint ya existía (creado por Gian), hacerlo DROP + ADD
-- Usa "phoneNumber" (camelCase) — 0003_fix_column_casing ya renombró phonenumber
ALTER TABLE clients
  DROP CONSTRAINT IF EXISTS clients_business_phone_key,
  ADD CONSTRAINT clients_business_phone_key UNIQUE ("businessId", "phoneNumber");

COMMIT;

-- ============================================================================
-- Después de correr: actualizar el código Node para que coincida con este schema:
-- authMiddleware.js, orderService.js, ordersController.js,
-- productsController.js, validate.js, Order.js, Customer.js, Business.js
-- ============================================================================