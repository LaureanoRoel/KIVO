-- Migration 0002: Corrige el casing de columnas a camelCase (idempotente)
-- Si ya corriste esta migration, los RENAME COLUMN fallarán (la columna ya no existe).
-- Este script usa bloques DO para ser idempotente: ignora columnas ya renombradas.

BEGIN;

DO $$
DECLARE
  col TEXT;
BEGIN
  -- business
  SELECT column_name INTO col FROM information_schema.columns
  WHERE table_name = 'business' AND column_name = 'createdat';
  IF FOUND THEN
    EXECUTE 'ALTER TABLE business RENAME COLUMN createdat TO "createdAt"';
  END IF;

  SELECT column_name INTO col FROM information_schema.columns
  WHERE table_name = 'business' AND column_name = 'isactive';
  IF FOUND THEN
    EXECUTE 'ALTER TABLE business RENAME COLUMN isactive TO "isActive"';
  END IF;

  -- clients
  SELECT column_name INTO col FROM information_schema.columns
  WHERE table_name = 'clients' AND column_name = 'createdat';
  IF FOUND THEN
    EXECUTE 'ALTER TABLE clients RENAME COLUMN createdat TO "createdAt"';
  END IF;

  SELECT column_name INTO col FROM information_schema.columns
  WHERE table_name = 'clients' AND column_name = 'phonenumber';
  IF FOUND THEN
    EXECUTE 'ALTER TABLE clients RENAME COLUMN phonenumber TO "phoneNumber"';
  END IF;

  -- orderDetail
  SELECT column_name INTO col FROM information_schema.columns
  WHERE table_name = 'orderdetail' AND column_name = 'unitprice';
  IF FOUND THEN
    EXECUTE 'ALTER TABLE "orderDetail" RENAME COLUMN unitprice TO "unitPrice"';
  END IF;

  -- orders
  SELECT column_name INTO col FROM information_schema.columns
  WHERE table_name = 'orders' AND column_name = 'createdat';
  IF FOUND THEN
    EXECUTE 'ALTER TABLE orders RENAME COLUMN createdat TO "createdAt"';
  END IF;

  SELECT column_name INTO col FROM information_schema.columns
  WHERE table_name = 'orders' AND column_name = 'purchase_status';
  IF FOUND THEN
    EXECUTE 'ALTER TABLE orders RENAME COLUMN purchase_status TO "purchaseStatus"';
  END IF;

  -- productVariants
  SELECT column_name INTO col FROM information_schema.columns
  WHERE table_name = 'productvariants' AND column_name = 'createdat';
  IF FOUND THEN
    EXECUTE 'ALTER TABLE "productVariants" RENAME COLUMN createdat TO "createdAt"';
  END IF;

  SELECT column_name INTO col FROM information_schema.columns
  WHERE table_name = 'productvariants' AND column_name = 'isactive';
  IF FOUND THEN
    EXECUTE 'ALTER TABLE "productVariants" RENAME COLUMN isactive TO "isActive"';
  END IF;

  SELECT column_name INTO col FROM information_schema.columns
  WHERE table_name = 'productvariants' AND column_name = 'minimumstock';
  IF FOUND THEN
    EXECUTE 'ALTER TABLE "productVariants" RENAME COLUMN minimumstock TO "minimumStock"';
  END IF;

  -- products
  SELECT column_name INTO col FROM information_schema.columns
  WHERE table_name = 'products' AND column_name = 'createdat';
  IF FOUND THEN
    EXECUTE 'ALTER TABLE products RENAME COLUMN createdat TO "createdAt"';
  END IF;

  SELECT column_name INTO col FROM information_schema.columns
  WHERE table_name = 'products' AND column_name = 'isactive';
  IF FOUND THEN
    EXECUTE 'ALTER TABLE products RENAME COLUMN isactive TO "isActive"';
  END IF;

  -- stockHistory
  SELECT column_name INTO col FROM information_schema.columns
  WHERE table_name = 'stockhistory' AND column_name = 'createdat';
  IF FOUND THEN
    EXECUTE 'ALTER TABLE "stockHistory" RENAME COLUMN createdat TO "createdAt"';
  END IF;

  -- users
  SELECT column_name INTO col FROM information_schema.columns
  WHERE table_name = 'users' AND column_name = 'createdat';
  IF FOUND THEN
    EXECUTE 'ALTER TABLE users RENAME COLUMN createdat TO "createdAt"';
  END IF;

  SELECT column_name INTO col FROM information_schema.columns
  WHERE table_name = 'users' AND column_name = 'isactive';
  IF FOUND THEN
    EXECUTE 'ALTER TABLE users RENAME COLUMN isactive TO "isActive"';
  END IF;
END $$;

-- Recrear fn_items_bajo_stock con el nombre de columna correcto ("minimumStock")
-- Importante: esta función debe existir después del rename.
CREATE OR REPLACE FUNCTION fn_items_bajo_stock(p_order_id uuid)
RETURNS TABLE (
  product_variant_id uuid,
  variant_name varchar,
  stock_actual integer,
  stock_minimo integer
)
LANGUAGE sql
STABLE
AS $$
  SELECT pv.id, pv."name" AS variant_name, pv.stock AS stock_actual,
         pv."minimumStock" AS stock_minimo
  FROM "orderDetail" od
  JOIN "productVariants" pv ON pv.id = od."productVariantId"
  WHERE od."orderId" = p_order_id
    AND pv."trackStock" = true
    AND (pv.stock < 0 OR pv.stock < pv."minimumStock");
$$;

COMMIT;