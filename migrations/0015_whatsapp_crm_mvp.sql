-- 0015_whatsapp_crm_mvp.sql
-- Base del MVP de WhatsApp + CRM: bandeja de conversaciones por emprendimiento.
--
--   1) "whatsappConfig" (ya existe) se reutiliza como la cuenta de WhatsApp de cada
--      emprendimiento: se agregan columnas, el phone number id pasa a ser único (el webhook
--      de Meta busca el negocio por ese dato) y el token deja de ser legible desde el front.
--   2) Tablas nuevas: contacts, conversations, messages. Todas con "businessId" y RLS.
--
-- Cómo se usa:
--   - El webhook de Meta no tiene sesión de usuario: escribe con el cliente de service role
--     (que se salta la RLS), buscando el negocio por "PHONE_NUMBER_ID".
--   - El dueño, con su sesión, lee y modifica contactos y conversaciones, lee mensajes y
--     guarda las respuestas que manda desde el dashboard. No puede editar ni borrar mensajes.
--   - El token de WhatsApp NO se guarda en la base para la demo: va en una variable de
--     entorno del backend. Más adelante se mueve a Vault. Por eso "ACCESS_TOKEN" pasa a
--     aceptar NULL.
--
-- IMPORTANTE: con permisos por columna, un SELECT * sobre "whatsappConfig" desde el front
-- falla; hay que pedir las columnas por nombre.

-- 1) whatsappConfig ---------------------------------------------------------------------

ALTER TABLE public."whatsappConfig"
  ADD COLUMN IF NOT EXISTS "displayPhoneNumber" text,
  ADD COLUMN IF NOT EXISTS "isActive" boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "createdAt" timestamptz NOT NULL DEFAULT now();

ALTER TABLE public."whatsappConfig" ALTER COLUMN "ACCESS_TOKEN" DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS whatsappconfig_phone_number_id_unique
  ON public."whatsappConfig" ("PHONE_NUMBER_ID");

-- La RLS tiene que estar activa para que la política de abajo aplique (si ya lo estaba, no cambia nada).
ALTER TABLE public."whatsappConfig" ENABLE ROW LEVEL SECURITY;

-- Desde el front solo se leen las columnas que no son secretas, y nada se escribe.
REVOKE ALL ON public."whatsappConfig" FROM anon, authenticated;
GRANT SELECT ("id", "businessId", "WABA_ID", "PHONE_NUMBER_ID", "displayPhoneNumber", "isActive", "createdAt")
  ON public."whatsappConfig" TO authenticated;
GRANT ALL ON public."whatsappConfig" TO service_role;

DROP POLICY IF EXISTS whatsappconfig_isolation_policy ON public."whatsappConfig";
DROP POLICY IF EXISTS whatsappconfig_select_own ON public."whatsappConfig";
CREATE POLICY whatsappconfig_select_own ON public."whatsappConfig"
  FOR SELECT TO authenticated
  USING (
    "businessId" IN (SELECT b.id FROM public.business b WHERE b."userId" = (SELECT auth.uid()))
  );

-- 2) Contactos --------------------------------------------------------------------------
-- Quien escribe por WhatsApp. Puede no ser todavía un cliente ("clientId" vacío). El teléfono
-- puede faltar porque WhatsApp, si el usuario activa un nombre de usuario, manda solo el
-- identificador propio (bsuid): hace falta al menos uno de los dos.

CREATE TABLE IF NOT EXISTS public.contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "businessId" uuid NOT NULL REFERENCES public.business(id) ON DELETE CASCADE,
  name text,
  "phoneNumber" text,
  bsuid text,
  "clientId" uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  stage text NOT NULL DEFAULT 'NUEVO'
    CHECK (stage IN ('NUEVO', 'EN_CONVERSACION', 'INTERESADO', 'CLIENTE', 'PERDIDO')),
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT contacts_phone_digits CHECK ("phoneNumber" IS NULL OR "phoneNumber" ~ '^[0-9]+$'),
  CONSTRAINT contacts_phone_or_bsuid CHECK ("phoneNumber" IS NOT NULL OR bsuid IS NOT NULL),
  CONSTRAINT contacts_id_business_unique UNIQUE (id, "businessId")
);

CREATE UNIQUE INDEX IF NOT EXISTS contacts_business_phone_unique
  ON public.contacts ("businessId", "phoneNumber")
  WHERE "phoneNumber" IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS contacts_business_bsuid_unique
  ON public.contacts ("businessId", bsuid)
  WHERE bsuid IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_contacts_business_stage
  ON public.contacts ("businessId", stage);

-- 3) Conversaciones ---------------------------------------------------------------------
-- Un hilo por contacto. La clave foránea compuesta impide que una conversación apunte a un
-- contacto de otro emprendimiento.

CREATE TABLE IF NOT EXISTS public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "businessId" uuid NOT NULL REFERENCES public.business(id) ON DELETE CASCADE,
  "contactId" uuid NOT NULL,
  "aiEnabled" boolean NOT NULL DEFAULT false,
  "lastInboundAt" timestamptz,
  "lastMessageAt" timestamptz,
  "unreadCount" integer NOT NULL DEFAULT 0 CHECK ("unreadCount" >= 0),
  notes text NOT NULL DEFAULT '',
  profile jsonb NOT NULL DEFAULT '{}'::jsonb,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conversations_contact_fk FOREIGN KEY ("contactId", "businessId")
    REFERENCES public.contacts (id, "businessId") ON DELETE CASCADE,
  CONSTRAINT conversations_business_contact_unique UNIQUE ("businessId", "contactId"),
  CONSTRAINT conversations_id_business_unique UNIQUE (id, "businessId")
);

CREATE INDEX IF NOT EXISTS idx_conversations_business_last_msg
  ON public.conversations ("businessId", "lastMessageAt" DESC NULLS LAST);

-- 4) Mensajes ---------------------------------------------------------------------------
-- "waMessageId" es el id que da Meta: único, para no duplicar un mensaje si el webhook se
-- reintenta. Puede ser NULL (un envío que falló no tiene id). "body" es el texto.

CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "businessId" uuid NOT NULL REFERENCES public.business(id) ON DELETE CASCADE,
  "conversationId" uuid NOT NULL,
  "waMessageId" text UNIQUE,
  direction text NOT NULL CHECK (direction IN ('INBOUND', 'OUTBOUND')),
  sender text NOT NULL CHECK (sender IN ('customer', 'owner', 'ai')),
  type text NOT NULL DEFAULT 'text',
  body text,
  status text NOT NULL DEFAULT 'SENT'
    CHECK (status IN ('SENT', 'DELIVERED', 'READ', 'FAILED')),
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT messages_conversation_fk FOREIGN KEY ("conversationId", "businessId")
    REFERENCES public.conversations (id, "businessId") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_created
  ON public.messages ("conversationId", "createdAt" ASC);

-- 5) Permisos y RLS ---------------------------------------------------------------------

ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.contacts, public.conversations, public.messages FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.contacts, public.conversations TO authenticated;
GRANT SELECT, INSERT ON public.messages TO authenticated;
GRANT ALL ON public.contacts, public.conversations, public.messages TO service_role;

DROP POLICY IF EXISTS contacts_business_policy ON public.contacts;
CREATE POLICY contacts_business_policy ON public.contacts
  FOR ALL TO authenticated
  USING (
    "businessId" IN (SELECT b.id FROM public.business b WHERE b."userId" = (SELECT auth.uid()))
  )
  WITH CHECK (
    "businessId" IN (SELECT b.id FROM public.business b WHERE b."userId" = (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS conversations_business_policy ON public.conversations;
CREATE POLICY conversations_business_policy ON public.conversations
  FOR ALL TO authenticated
  USING (
    "businessId" IN (SELECT b.id FROM public.business b WHERE b."userId" = (SELECT auth.uid()))
  )
  WITH CHECK (
    "businessId" IN (SELECT b.id FROM public.business b WHERE b."userId" = (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS messages_select_own ON public.messages;
CREATE POLICY messages_select_own ON public.messages
  FOR SELECT TO authenticated
  USING (
    "businessId" IN (SELECT b.id FROM public.business b WHERE b."userId" = (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS messages_insert_own ON public.messages;
CREATE POLICY messages_insert_own ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (
    "businessId" IN (SELECT b.id FROM public.business b WHERE b."userId" = (SELECT auth.uid()))
  );

-- 6) Realtime: que la bandeja se actualice sola ------------------------------------------

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables
                   WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'conversations') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.conversations;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables
                   WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'messages') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
    END IF;
  END IF;
END $$;