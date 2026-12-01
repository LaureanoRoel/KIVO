-- 0009: versiona la bitácora de cambios de pedidos (systemLogs) que Data creó directo en Supabase.
-- Es la misma tabla, función y trigger que Data pasó por Discord (6/11), con estos ajustes:
--   1) CREATE TABLE IF NOT EXISTS: se puede correr aunque la tabla ya exista (en la base ya está).
--   2) La política pasa de FOR ALL a FOR SELECT. Con FOR ALL cualquier usuario logueado podía
--      borrar o editar su propia bitácora desde la API y falsear get_kpi_order_processing_time.
--      Los registros los escribe solo el trigger (SECURITY DEFINER), que no depende de esta política.
--   3) fn_log_order_updates con SET search_path = public (una función SECURITY DEFINER sin
--      search_path fijo es un riesgo conocido) y sin EXECUTE desde la API (es solo de trigger).
--   4) El trigger escucha solo UPDATE OF status, "purchaseStatus" (la función solo mira esas dos).
--   5) Índice para consultar el historial de un pedido.
--   6) Se elimina fn_log_order_status_change: Data la reemplazó por fn_log_order_updates y ya no
--      tiene trigger (en la base quedó trg_audit_order_system). Si algún trigger la siguiera usando,
--      el DROP falla a propósito (no usa CASCADE).
-- Idempotente: se puede correr más de una vez.

CREATE TABLE IF NOT EXISTS public."systemLogs" (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "businessId" UUID NOT NULL REFERENCES public.business(id) ON DELETE CASCADE,
    entity CHARACTER VARYING(50) NOT NULL,  -- 'ORDER_STATUS', 'PURCHASE_STATUS' (y a futuro 'PRODUCT_ACTIVE')
    "entityId" UUID NOT NULL,               -- id de la orden, variante o producto afectado
    "oldValue" TEXT,                        -- valor anterior (ej. 'PENDING')
    "newValue" TEXT NOT NULL,               -- valor nuevo (ej. 'IN_PROGRESS')
    "changedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public."systemLogs" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS system_logs_isolation_policy ON public."systemLogs";
CREATE POLICY system_logs_isolation_policy ON public."systemLogs"
    FOR SELECT USING ("businessId" IN (
        SELECT b.id FROM public.business b WHERE b."userId" = auth.uid()
    ));

CREATE INDEX IF NOT EXISTS idx_systemlogs_entity
    ON public."systemLogs" ("businessId", entity, "entityId", "changedAt" DESC);

CREATE OR REPLACE FUNCTION public.fn_log_order_updates()
RETURNS TRIGGER AS $$
BEGIN
    -- 1. Cambio de estado logístico (status)
    IF (OLD.status IS DISTINCT FROM NEW.status) THEN
        INSERT INTO public."systemLogs" ("businessId", entity, "entityId", "oldValue", "newValue", "changedAt")
        VALUES (NEW."businessId", 'ORDER_STATUS', NEW.id, OLD.status::TEXT, NEW.status::TEXT, now());
    END IF;

    -- 2. Cambio de estado de pago (purchaseStatus)
    IF (OLD."purchaseStatus" IS DISTINCT FROM NEW."purchaseStatus") THEN
        INSERT INTO public."systemLogs" ("businessId", entity, "entityId", "oldValue", "newValue", "changedAt")
        VALUES (NEW."businessId", 'PURCHASE_STATUS', NEW.id, OLD."purchaseStatus"::TEXT, NEW."purchaseStatus"::TEXT, now());
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.fn_log_order_updates() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_audit_order_status ON public.orders;
DROP TRIGGER IF EXISTS trg_audit_order_system ON public.orders;
CREATE TRIGGER trg_audit_order_system
    AFTER UPDATE OF status, "purchaseStatus" ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.fn_log_order_updates();

DROP FUNCTION IF EXISTS public.fn_log_order_status_change();