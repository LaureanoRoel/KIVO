-- Estas 5 tablas tenían RLS activado pero sin ninguna política, lo que
-- bloqueaba cualquier insert/update/select (incluso para el dueño del dato).
-- Mismo criterio que ya usan products_isolation_policy, orders_isolation_policy, etc.

CREATE POLICY productvariants_isolation_policy ON "productVariants"
FOR ALL
USING (
  "productId" IN (
    SELECT p.id FROM products p
    JOIN business b ON b.id = p."businessId"
    WHERE b."userId" = auth.uid()
  )
);

CREATE POLICY orderdetail_isolation_policy ON "orderDetail"
FOR ALL
USING (
  "orderId" IN (
    SELECT o.id FROM orders o
    JOIN business b ON b.id = o."businessId"
    WHERE b."userId" = auth.uid()
  )
);

CREATE POLICY stockhistory_isolation_policy ON "stockHistory"
FOR ALL
USING (
  "productVariantId" IN (
    SELECT pv.id FROM "productVariants" pv
    JOIN products p ON p.id = pv."productId"
    JOIN business b ON b.id = p."businessId"
    WHERE b."userId" = auth.uid()
  )
);

CREATE POLICY users_isolation_policy ON users
FOR ALL
USING (id = auth.uid());

CREATE POLICY whatsappconfig_isolation_policy ON "whatsappConfig"
FOR ALL
USING (
  "businessId" IN (
    SELECT b.id FROM business b WHERE b."userId" = auth.uid()
  )
);