# Bandeja de WhatsApp + IA que arma pedidos

Un cliente escribe por WhatsApp → el mensaje se guarda (webhook) → la IA lo interpreta →
crea el pedido en **Recibidos** (y, si se activa, lo confirma) → le contesta al cliente.
El emprendedor puede ver todo en la pantalla **Bandeja** (`/bandeja`).

## Cómo funciona

1. `POST /api/whatsapp/webhook` guarda el mensaje (como antes) y le responde 200 a Meta.
2. **Después** de responder, `whatsappOrderAI.handleSaved` corre en segundo plano
   (si `WHATSAPP_AI_ENABLED=true` y la conversación tiene `aiEnabled = true`).
3. La IA (Gemini, con *function calling*) recibe el catálogo del emprendimiento, los últimos
   mensajes y el texto del cliente, y elige **una** herramienta:
   - `crear_pedido` → ítems `{variantId, quantity}` (+ entrega, dirección, notas).
   - `pedir_aclaracion` → una pregunta al cliente cuando no entiende o falta algo.
   - `responder` → una respuesta simple (precio, horario, etc.).
   - `derivar_a_emprendedor` → el cliente pide hablar con una persona, quiere pagar, reclama o pide algo fuera del catálogo: **la IA se apaga en esa conversación** y le avisa al cliente.
4. El servidor **valida todo** contra la base antes de crear nada y manda la respuesta por la
   API de WhatsApp (`whatsappSender.sendText`).

### Seguridad (por qué no se puede "hackear" con un mensaje)
- El texto del cliente es *dato no confiable*: va solo en el contenido del mensaje, nunca en las instrucciones del sistema.
- La IA solo elige `variantId` y cantidad. Precios, stock, cliente y `businessId` salen de la base / de `whatsappConfig`, nunca del texto.
- Tope de 10 ítems y cantidad 1–50 por ítem; límite de 20 mensajes/hora por contacto.
- Un mensaje repetido no duplica el pedido (`whatsappMessageId` único → 409 → se ignora).
- Los logs no incluyen contenido de mensajes, teléfonos ni tokens.
- Todo viene **apagado por defecto**.

## Variables de entorno (Render)

| Variable | Valor | Para qué |
|---|---|---|
| `WHATSAPP_AI_ENABLED` | `true` | Prende la IA (sin esto no hace nada) |
| `WHATSAPP_AI_AUTOCONFIRM` | `true` / vacío | Si es `true` además de crear confirma el pedido (descuenta stock). Vacío = queda en Recibidos para que lo confirmes vos |
| `WHATSAPP_AI_MODEL` | `gemini-3.5-flash-lite` (default) | Modelo principal |
| `WHATSAPP_AI_FALLBACK_MODEL` | `gemini-3.1-flash-lite` (default) | Si el principal da 503 "high demand" |
| `WHATSAPP_GRAPH_VERSION` | `v23.0` (default) | Versión de la Graph API |
| `GEMINI_API_KEY` | la real | Ya existe para el asistente |

## Endpoints nuevos (`/api/inbox`, con login y `X-Business-Id`)

- `GET /conversations?unread=true` — lista con contacto y último mensaje.
- `GET /conversations/:id/messages` — mensajes del más viejo al más nuevo.
- `GET /conversations/:id/orders` — pedidos del cliente de esa conversación.
- `PATCH /conversations/:id` — `{aiEnabled}`, `{notes}`, `{read:true}` o `{stage}` (etapa del contacto: `NUEVO`, `EN_CONVERSACION`, `INTERESADO`, `CLIENTE`, `PERDIDO`).
- `POST /conversations/:id/messages` — `{body}`: el emprendedor le escribe al cliente. Solo dentro de las 24 h del último mensaje del cliente (si no, 409 `WINDOW_CLOSED`). Al enviar, la IA de esa conversación se apaga.

## Relación con Clientes y Pedidos

Al crear un pedido la IA busca al cliente por teléfono (con y sin el 9 argentino: `549…` / `54…`); si no existe lo crea en **Clientes**, enlaza el contacto de WhatsApp con ese cliente y crea el pedido en **Pedidos › Recibidos** con origen WhatsApp. La ficha de la Bandeja muestra los pedidos de ese cliente.

## Pendientes a verificar contra la base real

- `conversations.aiEnabled` (boolean), `notes`, `unreadCount`, `lastMessageAt`, `lastInboundAt` y `contacts.clientId`, `contacts.stage` existen (migración 0015).
- `contacts.stage` usa esos 5 valores (`select distinct stage from contacts;`). Si usa otros, cambiá `STAGES` en `inboxController.js` y `ETAPAS`/`ORDEN_ETAPAS` en `frontend/src/features/bandeja/presentacion.js`.
- `messages.sender` acepta `'customer'`, `'owner'` (el emprendedor) y `'ai'` (lo confirma el CHECK de la migración 0015).
- Políticas RLS: `authenticated` puede leer `conversations`, `contacts`, `messages` de su emprendimiento (si la lista sale vacía y en Supabase hay filas, falta esto).
- `src/config/gemini.js` exporta el cliente (el código prueba `gemini`, `ai`, `client` o el módulo mismo).
- El `ACCESS_TOKEN` de `whatsappConfig` es válido y el número de prueba tiene al destinatario en su lista de permitidos (error 131030 si no).