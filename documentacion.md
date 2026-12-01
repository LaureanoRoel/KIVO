# Documentación de uso de la API - Gestor Inteligente de Pedidos, Ventas y Stock

## Descripción general

Esta API gestiona emprendimientos, productos, variantes, clientes, pedidos y trazabilidad de stock en un entorno multi-tenant aislado por emprendimiento (`business`).

El sistema está sincronizado con el esquema de base de datos y usa funciones atómicas en PostgreSQL (`confirmar_pedido`, `cancelar_pedido`, `fn_items_bajo_stock`) para garantizar la seguridad de stock en confirmaciones y cancelaciones.

> **Nota para Frontend:** las respuestas devuelven el objeto o la lista directamente, sin envolver en `{ message, data }`. Los campos vienen en `camelCase`, igual que las columnas de la base de datos.

---

## Configuración y uso

1. Clonar el repositorio del proyecto:
   ```bash
   git clone https://github.com/LaureanoRoel/KIVO.git
   cd KIVO
   ```

2. Instalar las dependencias:
   ```bash
   npm install
   ```

3. Configurar las variables de entorno en un archivo `.env` (ver `.env.example`):
   ```
   PORT=4000
   SUPABASE_URL=https://tu-proyecto.supabase.co
   SUPABASE_ANON_KEY=tu-anon-key
   SUPABASE_SERVICE_ROLE_KEY=tu-service-role-key
   ```

4. Aplicar las migraciones en Supabase, **en este orden**:
   - `migrations/0001_fix_schema.sql`
   - `migrations/0002_fix_column_casing.sql`
   - `migrations/0003_trigger_stock_y_campos_mvp.sql`
   - `migrations/0004_add_users_table.sql`
   - `migrations/0005_add_missing_rls_policies.sql`
   - `migrations/0006_restaura_fk_users_auth.sql`: restaura la FK `public.users.id → auth.users.id`. Si hay filas huérfanas en `public.users`, frena con un mensaje claro en vez de fallar a medias.
   - `migrations/0007_versiona_vistas_kpi_y_cierra_acceso.sql`: versiona las 9 vistas de KPIs de Data (`kpi_*` y `view_*`) y las pasa a `security_invoker = true`, de modo que cada usuario ve solo las filas de su emprendimiento. Quita el acceso del rol `anon` y deja `SELECT` solo para `authenticated`.
   - `migrations/0008_restringe_ejecucion_funciones.sql`: las funciones de negocio y de KPIs (`confirmar_pedido`, `cancelar_pedido`, `fn_items_bajo_stock`, `restock_product_variant`, `get_kpi_*`) quedan ejecutables solo por usuarios logueados; las funciones que solo usan los triggers no son ejecutables por ningún rol de la API.
   - `migrations/0009_versiona_systemlogs.sql`: versiona la bitácora de cambios de pedidos (`systemLogs`, su función y su trigger `trg_audit_order_system`), que Data había creado directo en Supabase. La política pasa a solo lectura (`SELECT`): los registros los escribe únicamente el trigger.
   - `migrations/0010_versiona_funciones_kpi_y_restock.sql`: versiona las funciones `get_kpi_*` y `restock_product_variant` de Data y las pasa a `SECURITY INVOKER`: corren con los permisos de quien las llama, así que aplica la RLS y un usuario ya no puede pedir los KPIs de otro emprendimiento ni sumar stock a una variante ajena.
   - `migrations/0011_agrega_tipo_initial_stockhistory.sql`: agrega el valor `INITIAL` al tipo `stockMovementType`, para el stock con el que arranca una variante. **Ejecutarla sola**, en una ejecución aparte de la 0012.
   - `migrations/0012_confirmar_pedido_409_y_stock_bajo.sql`: `confirmar_pedido` revisa el stock antes de descontar y, si falta, falla con el código `PT409` y el detalle de los faltantes; `fn_items_bajo_stock` pasa al criterio `stock <= minimumStock`. El backend todavía no traduce ese error a 409 (ver *Pendiente*).
   - `migrations/0013_imagenes_de_producto_storage.sql`: agrega `products."imageUrl"`, versiona el bucket `product-images` (público, máximo 5 MB, solo JPG, PNG y WebP; ya existía creado a mano) y crea las políticas de `storage.objects`: un usuario logueado solo puede subir, ver, reemplazar y borrar archivos de la carpeta de sus emprendimientos (`<businessId>/<archivo>`). Si al aplicarla da `must be owner of table objects`, crear esas cuatro políticas desde Storage → Policies. Aplicada y verificada en Supabase el 23 de noviembre.

   **Importante:** todas son idempotentes — usan `IF NOT EXISTS` / `CREATE OR REPLACE` / bloques `DO` que chequean antes de renombrar. Si ya corriste una versión anterior, podés volver a correrlas sin que fallen.

   **Datos de prueba (opcional): Caso Modelo para QA.** `seeds/caso_modelo.sql` asigna el negocio de prueba "Moda Urbana VIP" (Campera Frisa con dos variantes y stock bajo en la XL) a la cuenta de QA y carga 2 clientes de ejemplo ficticios. En el archivo del repo el email es el placeholder `EMAIL_DE_QA`: **reemplazalo en una copia local, corré esa copia en el SQL Editor y nunca commitees el email real.** Se puede correr más de una vez. La cuenta de QA tiene que existir antes en Supabase Auth.

   > **Seguridad:** desde las migraciones 0007, 0008 y 0010 la anon key (que es pública) ya no puede leer vistas de KPIs ni ejecutar funciones de la base, y las funciones de KPIs y `restock_product_variant` aplican la RLS del usuario que las llama. Cualquier script o dashboard que las use tiene que hacerlo con la sesión de un usuario logueado.

   > **Regla del equipo:** ningún cambio de estructura ni carga de datos se hace directo en Supabase. Se propone por PR (migración en `migrations/` o seed en `seeds/`), se revisa y recién después se aplica en el SQL Editor. Ver "Proceso de trabajo" al final.

5. Iniciar el servidor en modo desarrollo:
   ```bash
   npm run dev
   ```

6. Ejecutar la suite de pruebas:
   ```bash
   npm test
   ```

### Requisitos previos

- Node.js v18+
- Una instancia de Supabase con el esquema de la base de datos aplicado (ver migraciones).

---

## Autenticación

Todos los endpoints bajo `/api/business`, `/api/products` y `/api/orders` requieren el header:

```
Authorization: Bearer <token de Supabase Auth>
```

`/api/business` usa una validación más liviana (`verifyToken`): solo exige estar logueado, porque un usuario recién registrado todavía no tiene ningún emprendimiento.

El resto de los endpoints (`/api/products`, `/api/orders`) usan el middleware completo (`authMiddleware`): valida el token, busca en `business` **todos** los emprendimientos cuyo `userId` coincide con el usuario autenticado, y a partir de ahí todas las consultas del request quedan filtradas por un `businessId` concreto.

| Código | Motivo |
|---|---|
| `401` | Falta el header, el token es inválido o expiró |
| `403` | El usuario no tiene ningún emprendimiento configurado |
| `400` | El usuario tiene más de un emprendimiento y no mandó el header `X-Business-Id` (ver sección "Emprendimientos") |

**Sí existe una tabla `public.users`**, sincronizada automáticamente con `auth.users` (el login interno de Supabase) mediante un trigger (`migrations/0004_add_users_table.sql`). `business.userId` referencia esta tabla, no `auth.users` directamente. El flujo real para un usuario nuevo es:

1. Frontend llama `supabase.auth.signUp()` directo contra Supabase (no pasa por esta API).
2. El trigger `on_auth_user_created` crea automáticamente la fila correspondiente en `public.users` — no requiere ninguna llamada extra del frontend.
3. Con el token que devuelve el signup, llama `GET /api/business` — si es un usuario nuevo, devuelve `[]`.
4. Con el array vacío, el frontend muestra "creá tu emprendimiento" y llama `POST /api/business`.
5. Recién ahí el resto de los endpoints dejan de devolver `403`.

> **Importante:** si `migrations/0004_add_users_table.sql` no se corrió en el proyecto de Supabase (no alcanza con tenerla en el repo, hay que ejecutarla manualmente en el SQL Editor), `POST /api/business` falla con `violates foreign key constraint "business_userId_fkey"` porque la fila en `public.users` nunca se crea.

> **Verificación:** `public.users.id` debe tener la FK `users_id_fkey` hacia `auth.users(id)` (así la define la migración 0004). El 2026-11-01 se detectó que en la base de desarrollo esa FK se había perdido (la tabla fue recreada sin ella y quedó un usuario de relleno sin cuenta de login). La migración que la restaura está preparada y pendiente de aplicar (ver "Pendiente").

---

## Formato de errores

| Caso | Estado | Body |
|---|---|---|
| Error general | 4xx / 5xx | `{ "error": "mensaje" }` |
| Validación de campos | `400` | `{ "error": "Datos inválidos", "details": { "campo": ["mensaje"] } }` |
| Validación del objeto completo (ej: PATCH con body vacío) | `400` | `{ "error": "Mandá al menos un campo para actualizar", "details": {} }` |
| Recurso inexistente o de otro emprendimiento | `404` | `{ "error": "No encontrado" }` (el texto puede variar, ej: `Variante no encontrada`) |
| Registro duplicado (índice único) | `409` | `{ "error": "Registro duplicado" }` |
| Error de base de datos no previsto | `500` | `{ "error": "Error de base de datos" }` |

Para ver la causa real de un `500`, mirar la consola donde corre `npm run dev`.

---

## 1. Emprendimientos (`/api/business`)

### Modelo Business

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | uuid | PK |
| `userId` | uuid | FK a `public.users` (el dueño) — sincronizada con `auth.users` vía trigger |
| `name` | varchar | Nombre del emprendimiento |
| `slug` | text | Generado automáticamente a partir de `name` (ej: "Pastelería Ana" → `pasteleria-ana`), único |
| `whatsapp` | varchar | Opcional. Se guarda solo con dígitos |
| `deliveryModes` | text[] | Subconjunto de `retiro`, `envio` |
| `logoUrl` | text | Opcional |
| `greetingMessage` | text | Opcional |
| `createdAt` | timestamptz | Timestamp de creación |

Un usuario puede tener **hasta 3 emprendimientos** — un trigger en la base (`check_max_business_per_user`) bloquea el 4to como resguardo final, aunque el frontend ya debería limitarlo a 3 en su interfaz.

### Listar mis emprendimientos

**`GET /api/business`**

Devuelve los emprendimientos del usuario logueado. Usuario sin ninguno → `[]` (no es un error).

### Crear un emprendimiento

**`POST /api/business`**

Body:
```json
{
  "name": "Pastelería Ana",
  "whatsapp": "5491122334455",
  "deliveryModes": ["retiro", "envio"],
  "logoUrl": "https://...",
  "greetingMessage": "¡Hola! Gracias por escribirnos"
}
```

- Solo `name` es obligatorio.
- El `slug` se genera solo; si ya existe, le agrega un sufijo numérico (`pasteleria-ana-2`).

Respuesta `201 Created`: el emprendimiento creado.

### Editar un emprendimiento

**`PATCH /api/business/:id`**

Body: cualquier subconjunto (al menos un campo) de lo que acepta el `POST`: `name`, `whatsapp`, `deliveryModes`, `logoUrl`, `greetingMessage`. Mismas reglas de validación que el alta.

```json
{ "name": "Pastelería Ana Deluxe", "greetingMessage": "¡Hola!" }
```

- Solo hace falta el Bearer token (usa `verifyToken`); el emprendimiento se identifica por el `:id` de la URL, no por `X-Business-Id`.
- Solo el dueño puede editarlo (se filtra por `userId`, además de la RLS). Si no es suyo o no existe: `404`.
- **El `slug` no cambia al renombrar**: es parte del link público.
- Body vacío → `400`: `Mandá al menos un campo para actualizar`.

Respuesta `200 OK`: la fila completa del emprendimiento actualizado.

### Trabajar con más de un emprendimiento

Si el usuario tiene **2 o 3** emprendimientos, el frontend tiene que indicar con cuál está trabajando en cada pedido a `/api/products` u `/api/orders`, mandando el header:

```
X-Business-Id: <id del emprendimiento activo>
```

Si tiene **uno solo**, el header es opcional (se usa ese directamente).

Si tiene más de uno y no manda el header, la API responde `400` con la lista completa de sus emprendimientos en el body — pensado para armar el selector sin otra llamada:
```json
{
  "error": "Tenés más de un emprendimiento: indicá cuál usar con el header X-Business-Id",
  "businesses": [{ "id": "...", "name": "...", "slug": "..." }]
}
```

---

## 2. Healthcheck

**`GET /api`** — sin autenticación.

Respuesta `200 OK`:
```json
{
  "message": "API Gestor de Pedidos funcionando correctamente 🚀",
  "version": "1.0.0"
}
```

---

## 3. Productos y variantes (`/api/products`)

### Modelo Product

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | uuid | PK |
| `businessId` | uuid | FK a `business` |
| `name` | varchar | Nombre del producto |
| `description` | text | Descripción opcional |
| `category` | text | Categoría opcional |
| `isActive` | boolean | `true` por defecto |
| `createdAt` | timestamptz | Timestamp de creación |

### Modelo ProductVariant

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | uuid | PK |
| `productId` | uuid | FK a `products` |
| `name` | varchar | Nombre de la variante (ej: "Talle M / Negro") |
| `description` | text | Opcional |
| `price` | numeric | Precio |
| `stock` | integer | Stock actual |
| `minimumStock` | integer | Stock mínimo para alertas |
| `brand` | text | Opcional |
| `sku` | text | Opcional |
| `attributes` | jsonb | Atributos dinámicos (ej: `{ "color": "negro", "talle": "M" }`) |
| `createdAt` | timestamptz | Timestamp de creación |
| `isActive` | boolean | `true` por defecto |
| `trackStock` | boolean | `true` por defecto. Si `false`, no controla stock en pedidos. |

### Listar todos los productos del emprendimiento

**`GET /api/products`**

Devuelve todos los productos (activos e inactivos) del emprendimiento autenticado, sin sus variantes.

### Listar productos activos con sus variantes

**`GET /api/products/active`**

Respuesta `200 OK`:
```json
[
  {
    "id": "e8a93b4a-9311-4122-83b1-9f931d87111a",
    "businessId": "b11a93b4-4122-83b1-9f93e8a93b4a",
    "name": "Remera de Padel DryFit",
    "description": "Remera deportiva respirable",
    "category": "ropa",
    "isActive": true,
    "createdAt": "2026-10-01T18:00:00.000Z",
    "productVariants": [
      {
        "id": "v1234567-89ab-cdef-0123-456789abcdef",
        "productId": "e8a93b4a-9311-4122-83b1-9f931d87111a",
        "name": "Talle M / Negro",
        "price": 15000.0,
        "stock": 20,
        "minimumStock": 3,
        "trackStock": true,
        "attributes": { "talle": "M", "color": "negro" }
      }
    ]
  }
]
```

### Obtener un producto por id

**`GET /api/products/:id`** — incluye `productVariants`.

### Crear un producto con sus variantes

**`POST /api/products`**

Body:
```json
{
  "name": "Paleta de Padel Carbono 3K",
  "description": "Paleta de formato gota con balance medio",
  "imageUrl": "https://<proyecto>.supabase.co/storage/v1/object/public/product-images/<businessId>/paleta.jpg",
  "variants": [
    {
      "name": "365g",
      "price": 180000.0,
      "stock": 5,
      "minimumStock": 1
    }
  ]
}
```

- Todo producto necesita al menos una variante. Si no tiene variantes reales, crear una con `name: "Universal"`.
- `imageUrl` es opcional: la URL pública de la foto en el bucket `product-images`, dentro de la carpeta del emprendimiento (`<businessId>/<archivo>`). Si no cumple (otro bucket, carpeta de otro emprendimiento, `http`, `..`, parámetros, extensión que no sea JPG, PNG o WebP) responde `400` con el detalle en `details.imageUrl`.

Respuesta `201 Created`: el producto creado, con `productVariants` anidadas.

### Actualizar un producto

**`PATCH /api/products/:id`**

Body con alguno de estos campos: `name`, `description`, `category`, `isActive`, `imageUrl` (ej: `{ "name": "Nuevo nombre" }`). Con `{ "isActive": true }` se reactiva un producto dado de baja y con `{ "imageUrl": null }` se quita la foto. Cualquier otro campo se descarta; un body vacío, o con solo campos desconocidos, da `400`. La imagen se valida igual que en el alta.

> **Límites actuales:** este endpoint **no edita variantes** (precio, stock mínimo, nombre de variante). El stock se cambia solo con `/variants/:variantId/stock`. El body se valida desde la rama de imágenes (ver "Pendiente").

### Dar de baja un producto (baja lógica)

**`PATCH /api/products/:id/deactivate`** — sin body.

Pone `isActive: false`. No borra la fila ni sus variantes, para conservar el historial de ventas.

### Ajustar stock manualmente

**`PATCH /api/products/variants/:variantId/stock`**

Para correcciones fuera del flujo de pedidos (reposición, pérdida, devolución).

Body:
```json
{
  "quantity": 5,
  "type": "RESTOCK"
}
```

- `quantity` puede ser negativo (salida) o positivo (entrada).
- `type` debe ser uno de: `RESTOCK`, `PRODUCTION`, `LOSS`, `RETURN`, `ADJUSTMENT`, `SALE`.
- Si el ajuste deja el stock en negativo y `trackStock = true`, responde `400`.

Respuesta `200 OK`:
```json
{ "variantId": "v1234567-89ab-cdef-0123-456789abcdef", "stock": 25 }
```

Cada ajuste se registra en `stockHistory`.

### Historial de stock de una variante

**`GET /api/products/variants/:variantId/stock-history?limit=50`**

Devuelve los movimientos de la variante, del más nuevo al más viejo. `limit` es opcional (por defecto 50, máximo 200).

```json
[
  { "id": "1d28c8f7-6184-455a-b30f-f7ca21264400", "quantity": -5, "type": "ADJUSTMENT", "createdAt": "2026-11-01T23:00:00.000Z" },
  { "id": "a5a492ae-30ff-43ae-b1f9-5f0c08c93726", "quantity": 5, "type": "RESTOCK", "createdAt": "2026-11-01T22:58:00.000Z" }
]
```

- `quantity` lleva signo (positivo suma, negativo resta). `type` es uno de los mismos de `/stock`.
- Una variante sin movimientos devuelve `[]` (no es un error). Si la variante no es del emprendimiento activo: `404 Variante no encontrada`.
- El stock inicial al crear el producto **no** se registra como movimiento: el historial muestra solo los ajustes y las ventas posteriores.

---

## 4. Pedidos (`/api/orders`)

### Modelo Order

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | uuid | PK |
| `businessId` | uuid | FK a `business` |
| `clientId` | uuid (nullable) | FK a `clients` — si es `null`, pedido anónimo. **Ojo:** en la API y en el body se llama `clientId`, pero la columna real en la base es `clientsId` (con "s") — el service hace esa traducción solo, no hace falta pensarlo desde el frontend. |
| `status` | enum | `PENDING`, `IN_PROGRESS`, `COMPLETED`, `DELIVERED`, `CANCELLED` |
| `origin` | enum | `WEB`, `WHATSAPP`, `INSTAGRAM` |
| `whatsappMessageId` | text (unique) | Para idempotencia del webhook |
| `purchaseStatus` | enum | `PENDING`, `PAID` |
| `total` | numeric | Total calculado al momento de creación |
| `createdAt` | timestamptz | Timestamp de creación |
| `deliveryMode` | enum (nullable) | `retiro` o `envio`. Opcional al crear, se puede completar después. |
| `expectedDate` | timestamptz (nullable) | Fecha estimada de entrega. Opcional. |
| `address` | text (nullable) | Dirección de envío. Opcional. |
| `notes` | text (nullable) | Notas del pedido. Opcional. |

---

### Listar pedidos del emprendimiento

**`GET /api/orders`** — incluye datos del cliente y los items del pedido.

### Obtener un pedido por id

**`GET /api/orders/:id`** — incluye cliente, items y nombre de la variante en cada item.

### Crear un pedido

**`POST /api/orders`**

Body:
```json
{
  "clientId": "c11a93b4-4122-83b1-9f93-e8a93b4a9311",
  "origin": "WHATSAPP",
  "whatsappId": "wamid.HBgLMDU0OTExMjM0NTY3OA==",
  "items": [
    { "productVariantId": "v1234567-89ab-cdef-0123-456789abcdef", "quantity": 2 }
  ]
}
```

- `clientId` y `whatsappId` son opcionales (pedido anónimo o sin WhatsApp).
- `origin` acepta `WEB` (default), `WHATSAPP` o `INSTAGRAM`.
- `deliveryMode`, `expectedDate`, `address` y `notes` también se pueden mandar acá, todos opcionales — si no se mandan, quedan en `null` y se pueden completar después con el `PATCH /api/orders/:id` de abajo.
- El precio de cada item se toma del precio actual de la variante y queda congelado en `orderDetail.unitPrice`.
- Si `whatsappId` ya existe (mensaje duplicado del webhook), responde `409`.

El pedido se crea en estado `PENDING`. **No descuenta stock todavía** — eso ocurre al confirmar.

Respuesta `201 Created`: el pedido creado.

### Completar datos de entrega

**`PATCH /api/orders/:id`**

Para completar `deliveryMode`, `expectedDate`, `address` o `notes` después de creado el pedido (ej: un pedido que entró por WhatsApp sin dirección y se completa más tarde). No toca items, status, total ni stock.

Body (al menos un campo):
```json
{ "address": "Av. Siempreviva 742", "deliveryMode": "envio" }
```

### Confirmar un pedido

**`PATCH /api/orders/:id/confirm`** — sin body.

Ejecuta la función `confirmar_pedido` en PostgreSQL:
1. Verifica que el pedido esté en estado `PENDING`.
2. Para cada item, descuenta el stock (solo si `trackStock = true`).
3. Registra los movimientos en `stockHistory` (tipo `SALE`).
4. Pasa el pedido a `IN_PROGRESS`.

Después de confirmar, verifica items con stock bajo usando `fn_items_bajo_stock`. Si hay alertas, se incluyen en la respuesta como `lowStockAlert`.

**Límites actuales (conocidos):** desde la migración 0012, `confirmar_pedido` revisa el stock antes de descontar y, si alguna variante trackeada no alcanza (o si el pedido no está en `PENDING`), falla con el código `PT409` y el detalle en `details`. El backend todavía no lo traduce: la API responde **`500`**, con ese mensaje en lugar de uno genérico. Antes de confirmar, el front revisa el stock por su cuenta. Está pendiente que responda `409` con la lista de faltantes (ver *Pendiente* y `docs/contratos.md`, fila 9).

### Cancelar un pedido

**`PATCH /api/orders/:id/cancel`** — sin body.

Ejecuta `cancelar_pedido`:
- Si el pedido está en `PENDING`, solo lo pasa a `CANCELLED` (no había stock descontado).
- Si está en `IN_PROGRESS` o `COMPLETED`, restituye el stock de cada item (solo variantes trackeadas) y registra el movimiento (tipo `RETURN`) antes de pasarlo a `CANCELLED`.
- Un pedido `DELIVERED` o ya `CANCELLED` no se puede cancelar — responde `400`.

### Avanzar el estado de preparación

**`PATCH /api/orders/:id/status`**

Solo para las transiciones posteriores a la confirmación:

```json
{ "status": "COMPLETED" }
```

`status` debe ser `COMPLETED` o `DELIVERED`. Para transiciones de `PENDING`→`IN_PROGRESS` usar `/confirm`; desde cualquier estado a `CANCELLED` usar `/cancel`.

**Límite actual:** el endpoint no valida desde qué estado se llama: acepta `COMPLETED` o `DELIVERED` desde cualquier estado. Un pedido sin confirmar puede quedar entregado sin descontar stock, o uno cancelado volver a entregado. El front solo ofrece el paso siguiente, así que desde la app no se da, pero la API sí lo permite. Pendiente: aceptar `COMPLETED` solo desde `IN_PROGRESS` y `DELIVERED` solo desde `COMPLETED`, y responder `409` en otro caso (`docs/contratos.md`, fila 10).

### Marcar el cobro

**`PATCH /api/orders/:id/payment`**

```json
{ "purchaseStatus": "PAID" }
```

`purchaseStatus` debe ser `PENDING` o `PAID`.

---

## 5. Clientes (`/api/clients`)

Cada cliente pertenece a un emprendimiento: nadie ve ni modifica los de otro. Todas las rutas piden `Authorization` y, si el usuario tiene 2 o 3 emprendimientos, `X-Business-Id`.

### Modelo Client

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | uuid | PK |
| `businessId` | uuid | FK a `business`. Sale siempre del token, nunca del body. |
| `name` | text | Obligatorio, hasta 150 caracteres |
| `phoneNumber` | text | Obligatorio. Se guarda solo con dígitos (8 a 15): `+54 9 11 5555-0101` queda `5491155550101`. Único dentro del emprendimiento. |
| `address` | text (nullable) | Hasta 300 caracteres |
| `notes` | text (nullable) | Hasta 500 caracteres |
| `createdAt` | timestamptz | Fecha de alta |

### Listar y buscar clientes

**`GET /api/clients`** devuelve los clientes del emprendimiento ordenados por nombre (`[]` si no hay).

**`GET /api/clients?search=texto`** devuelve solo los que coinciden. Busca en el nombre (cualquier texto, sin distinguir mayúsculas) y en el teléfono usando solo los dígitos del texto: `5555-9999` o `+54 11` encuentran por teléfono. Los caracteres `, ( ) " \ * % _` se ignoran en la parte del nombre, así que `García, Ana (x)` no rompe la búsqueda.

### Obtener un cliente

**`GET /api/clients/:id`** devuelve el cliente, o `404 Cliente no encontrado` si no existe o es de otro emprendimiento.

### Crear un cliente

**`POST /api/clients`**

```json
{
  "name": "Ana García",
  "phoneNumber": "+54 9 11 5555-0101",
  "address": "Calle 123",
  "notes": "Prefiere retiro"
}
```

Responde `201` con el cliente creado. Solo `name` y `phoneNumber` son obligatorios.

- Un teléfono repetido en el mismo emprendimiento responde `409 Registro duplicado` (restricción única `clients_business_phone_key`, migración 0003). El front puede ofrecer "usar el cliente existente" buscándolo por teléfono.
- Un teléfono con menos de 8 o más de 15 dígitos responde `400` con el detalle en `phoneNumber`.

### Editar un cliente

**`PATCH /api/clients/:id`**

```json
{ "notes": "Cambió de dirección" }
```

Acepta cualquier subconjunto (al menos un campo) de `name`, `phoneNumber`, `address` y `notes`, y modifica solo lo enviado. `address` y `notes` aceptan `null` para borrarlos. Responde `200` con el cliente actualizado, `404` si no es del emprendimiento y `400 Mandá al menos un campo para actualizar` si el body viene vacío. Si el teléfono nuevo ya existe en otro cliente del emprendimiento, `409`. Los campos `id`, `businessId` y `createdAt` se ignoran si se envían.

Para asociar un cliente a un pedido, se manda su `id` como `clientId` en `POST /api/orders`; la base rechaza un cliente que no sea del mismo emprendimiento.

---

## Pendiente

El detalle de cada ítem (endpoint, body y respuesta propuestos) está en el documento de contratos Front–Backend (`docs/contratos.md`).

**Prioridad alta**

- **Mapeo de mensaje de WhatsApp → pedido:** bloqueado en una decisión de diseño sin resolver (mensaje de formato fijo vs. conversación guiada / sesiones). Es el requisito duro del MVP sin código escrito.
- **Webhook de WhatsApp** (rama `feature/backend-whatsapp`): el handshake de verificación (`verificarWebhook`) ya funciona ahí, pero `recibirMensaje` → `procesarMensaje` sigue siendo un stub y la rama no está mergeada a `develop`.

**Prioridad media**

- **Editar variantes:** `PATCH /api/products/variants/:variantId` (nombre, precio, stock mínimo, sku, brand, description, trackStock, isActive), `POST /api/products/:id/variants` y `PATCH /api/products/variants/:variantId/deactivate` (baja lógica, como en productos, para no romper pedidos viejos). El stock sigue editándose solo con `/stock`.
- **Confirmar un pedido sin stock:** la migración 0012 ya hace que `confirmar_pedido` revise el stock antes de descontar. Falta que el backend lea `error.code` (`PT409`) y `error.details` y responda `409` con `{ "error": "No hay stock suficiente", "shortages": [{ "variantId", "requested", "available" }] }`. Hoy responde `500` (ver *Confirmar un pedido*).
- **Cambios de estado sin saltear pasos:** `PATCH /api/orders/:id/status` debe aceptar `COMPLETED` solo desde `IN_PROGRESS` y `DELIVERED` solo desde `COMPLETED`; si no, `409` con "El pedido está en X y no puede pasar a Y". Confirmar un pedido que no está en `PENDING` también debería dar `409`, no `500`.
- **Validar `PATCH /api/products/:id`:** resuelto junto con la imagen de producto: acepta solo `name`, `description`, `category`, `isActive` e `imageUrl`, y da `400` con el body vacío.
- **Crear producto de forma transaccional:** `POST /api/products` inserta el producto y después sus variantes; si falla la segunda parte (ejemplo real: un error de RLS) queda un producto sin variantes. Conviene hacerlo en una función de PostgreSQL.
- **`sku` único por emprendimiento:** hoy es único en toda la tabla, lo que impide que dos emprendimientos usen el mismo código.
- **`whatsappConfig.ACCESS_TOKEN` en texto plano:** hay que protegerlo (cifrado o Vault de Supabase) antes de conectar el bot con credenciales reales.

**Prioridad baja**

- Imagen de producto: la migración 0013 (aplicada el 23 de noviembre) agrega `products."imageUrl"` y deja el bucket `product-images` con sus permisos, y el backend ya acepta y valida `imageUrl` en `POST` y `PATCH /api/products`. Falta el front (subir el archivo con la sesión del usuario a `<businessId>/<archivo>` y mandar la URL pública). Lo mismo desbloquea subir el logo del emprendimiento, que puede usar la misma carpeta.
- Origen `FERIA` para ventas presenciales: agregar `FERIA` al enum de origen de `orders` (migración a escribir) y aceptarlo en `POST /api/orders`.
- Historial de estados del pedido (tabla y `statusLogs` en `GET /api/orders/:id`); se propone dejarlo para después del MVP. El front propuso una alternativa más simple: columnas `confirmedAt`, `completedAt`, `deliveredAt` y `cancelledAt` en `orders`. Antes de elegir, revisar si `systemLogs` y el trigger `fn_log_order_status_change` (de Data) ya registran los cambios de estado.
- Registrar el stock inicial como primer movimiento del historial con el tipo `INITIAL`, para distinguirlo de una reposición real. La migración 0011 ya agrega el valor a `stockMovementType`; falta que el backend lo guarde al crear el producto o la variante. Hoy el historial no coincide con el stock actual.
- `GET /api/products` con las variantes activas (`productVariants(*)`), para que el catálogo no pida cada producto pausado de a uno.
- `POST /api/products`: aceptar `trackStock` en cada variante (por defecto `true`). Hoy el esquema lo descarta y no se pueden crear productos "a pedido".
- Ingresar con Google: es configuración de Supabase Auth (proveedor Google con credenciales de Google Cloud), sin código de backend. El front ya tiene el botón.
- Endpoint `GET /api/dashboard/summary`: hoy el front calcula los KPIs con `/orders` y `/products`. Las vistas `kpi_*` y `view_*` que creó Data ya están versionadas y aisladas por negocio (`security_invoker`, sin acceso de `anon`; migración 0007), pero ningún endpoint las consume todavía. El criterio de venta (#130) quedó acordado con Data: pedido en `IN_PROGRESS`, `COMPLETED` o `DELIVERED`, con lo cobrado aparte (`PAID`); falta que ajusten las vistas (`docs/contratos.md`).
- Alertas de stock bajo: no se mandan notificaciones (decisión del grupo, para no saturar al emprendedor). El aviso es en pantalla: el semáforo del dashboard (rojo, amarillo y verde, con la regla de `docs/contratos.md`) y el `lowStockAlert` al confirmar un pedido. El criterio `stock <= minimumStock` ya está en la migración 0012; falta devolver `lowStockAlert` en camelCase (`docs/contratos.md`, fila 17).
- `src/models/*.js`: código muerto, no lo usa nada del backend actual (incluye `Customer.js`).
- Un `:id` que no es un UUID válido devuelve `500` en lugar de `404` (en productos, pedidos y clientes). Conviene validar el formato del id en un middleware común.

---

## Proceso de trabajo (Front, Backend y Data)

1. **Una sola fuente de verdad para la base.** El esquema vive en `migrations/` y los datos de prueba en `seeds/`. Nadie cambia tablas, columnas, vistas, policies ni buckets de Storage a mano en Supabase: se propone por PR, se revisa y después se aplica.
2. **Contrato antes del código.** Quien necesita algo de backend abre un issue con endpoint, body y respuesta esperada (un ejemplo JSON alcanza) y lo agrega a `docs/contratos.md`. Backend responde Aceptado, Cambiar (con motivo) o No por ahora.
3. **PR para todo.** Nadie sube directo a `develop` ni a `main`. Cada PR dice qué cambia, cómo se probó y si toca la base. Nunca se commitean `.env`, `node_modules` ni archivos sueltos.
4. **Qué es "hecho" para un endpoint:** está en `develop` y se probó con un usuario real; valida la entrada y responde errores en el formato de este documento; esta documentación y `docs/contratos.md` están actualizadas; el front lo consume y se vio funcionar de punta a punta.
5. **Dueños.** Backend: API y esquema. Data: métricas, KPIs y definiciones de campos (lo propone, backend lo implementa). Front: consume el contrato.

---

## Pruebas rápidas (curl)

El servidor corre en `http://localhost:4000`. Todos los endpoints bajo `/api/business`, `/api/products` y `/api/orders` requieren el header `Authorization: Bearer <JWT>`.

```bash
# 1. Healthcheck (sin auth)
curl http://localhost:4000/api

# 2. Mis emprendimientos
curl -H "Authorization: Bearer <JWT>" http://localhost:4000/api/business

# 3. Crear emprendimiento
curl -X POST http://localhost:4000/api/business \
  -H "Authorization: Bearer <JWT>" \
  -H "Content-Type: application/json" \
  -d '{"name":"Pastelería Ana"}'

# 4. Listar productos (con auth; agregar X-Business-Id si el usuario tiene más de un emprendimiento)
curl -H "Authorization: Bearer <JWT>" http://localhost:4000/api/products

# 5. Crear producto
curl -X POST http://localhost:4000/api/products \
  -H "Authorization: Bearer <JWT>" \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Product","variants":[{"name":"Universal","price":1000,"stock":10}]}'

# 6. Crear pedido
curl -X POST http://localhost:4000/api/orders \
  -H "Authorization: Bearer <JWT>" \
  -H "Content-Type: application/json" \
  -d '{"origin":"WEB","items":[{"productVariantId":"<UUID_VARIANTE>","quantity":2}]}'

# 7. Completar datos de entrega
curl -X PATCH http://localhost:4000/api/orders/<UUID_PEDIDO> \
  -H "Authorization: Bearer <JWT>" \
  -H "Content-Type: application/json" \
  -d '{"address":"Av. Siempreviva 742","deliveryMode":"envio"}'

# 8. Confirmar pedido
curl -X PATCH http://localhost:4000/api/orders/<UUID_PEDIDO>/confirm \
  -H "Authorization: Bearer <JWT>"

# 9. Cancelar pedido
curl -X PATCH http://localhost:4000/api/orders/<UUID_PEDIDO>/cancel \
  -H "Authorization: Bearer <JWT>"

# 10. Marcar pago
curl -X PATCH http://localhost:4000/api/orders/<UUID_PEDIDO>/payment \
  -H "Authorization: Bearer <JWT>" \
  -H "Content-Type: application/json" \
  -d '{"purchaseStatus":"PAID"}'

# 11. Editar emprendimiento
curl -X PATCH http://localhost:4000/api/business/<UUID_EMPRENDIMIENTO> \
  -H "Authorization: Bearer <JWT>" \
  -H "Content-Type: application/json" \
  -d '{"name":"Pastelería Ana Deluxe"}'

# 12. Historial de stock de una variante
curl -H "Authorization: Bearer <JWT>" \
  "http://localhost:4000/api/products/variants/<UUID_VARIANTE>/stock-history?limit=10"

# 13. Crear un cliente
curl -X POST http://localhost:4000/api/clients \
  -H "Authorization: Bearer <JWT>" \
  -H "Content-Type: application/json" \
  -d '{"name":"Ana García","phoneNumber":"+54 9 11 5555-0101"}'

# 14. Buscar clientes por nombre o teléfono
curl -H "Authorization: Bearer <JWT>" \
  "http://localhost:4000/api/clients?search=5555-0101"
```

> Reemplazá `<JWT>` por el token de Supabase Auth del usuario logueado.

> **En PowerShell** `curl` es un alias de `Invoke-WebRequest` y no acepta `-H`. Usar `Invoke-RestMethod`:
> ```powershell
> $h = @{ Authorization = "Bearer $token" }
> Invoke-RestMethod -Uri "http://localhost:4000/api/business" -Headers $h
> Invoke-RestMethod -Method Patch -Uri "http://localhost:4000/api/business/$bizId" -Headers $h `
>   -ContentType "application/json" -Body (@{ name = "Nuevo nombre" } | ConvertTo-Json)
> ```
> El token se obtiene con un login contra Supabase (`POST <SUPABASE_URL>/auth/v1/token?grant_type=password`, header `apikey` con la anon key). Dura aproximadamente una hora.

---

## Anexo: historial de cambios de arquitectura

- **Sincronización con el esquema de base de datos:** los modelos, controllers, rutas y servicios usan nombres en inglés (`orders`, `products`, `business`, `clients`).
- **Aislamiento multi-tenant:** filtrado automático por `req.businessId` en `BaseController` y en los controllers específicos.
- **Alta de emprendimiento:** endpoints `GET`/`POST /api/business` (antes no existían — un usuario recién registrado no tenía forma de crear su emprendimiento desde la API).
- **Tabla `public.users`:** agregada en `migrations/0004_add_users_table.sql`, sincronizada automáticamente con `auth.users` por trigger (`on_auth_user_created`) — `business.userId` la referencia a ella, no a `auth.users` directamente.
- **Políticas de RLS en Supabase:** implementadas y activas en las 10 tablas (`migrations/0005_add_missing_rls_policies.sql` completó las 5 que faltaban: `productVariants`, `orderDetail`, `stockHistory`, `users`, `whatsappConfig` — tenían RLS activado sin ninguna política, lo que bloqueaba cualquier operación). El aislamiento por `businessId` queda doblemente cubierto: por código y por RLS.
- **Multi-negocio:** un usuario puede tener hasta 3 emprendimientos; si tiene más de uno, el frontend elige cuál usar con el header `X-Business-Id`.
- **Clientes identificados por teléfono:** `clients` no tiene campo `email` (a propósito — el cliente se identifica por WhatsApp/feria, no por mail); `UNIQUE (businessId, phoneNumber)` evita duplicados dentro de un mismo emprendimiento.
- **Datos de entrega en pedidos:** `deliveryMode`, `expectedDate`, `address` y `notes` agregados al modelo `Order`, aceptados en `POST /api/orders` y completables después con `PATCH /api/orders/:id`.
- **Baja lógica:** `PATCH /api/products/:id/deactivate` en vez de un `DELETE` físico.
- **Seguridad transaccional en base de datos:** funciones `confirmar_pedido`, `cancelar_pedido` y `fn_items_bajo_stock` en PL/pgSQL.
- **Idempotencia del webhook de WhatsApp:** índice único en `whatsappMessageId` evita pedidos duplicados (`409`).
- **Control de stock por variante (`trackStock`):** las variantes con `trackStock = false` (a pedido) no afectan el inventario en confirmaciones, cancelaciones ni ajustes manuales.
- **Testing:** `app.js` exporta la instancia de Express para tests sin levantar un servidor real.
- **Editar emprendimiento:** `PATCH /api/business/:id` (subconjunto de campos, `slug` fijo, solo el dueño).
- **Historial de stock:** `GET /api/products/variants/:variantId/stock-history`.
- **Formato de errores:** el middleware `validate` devuelve el mensaje de errores del objeto completo (ej: PATCH con body vacío) en `error`, no solo `Datos inválidos`. Afecta también a `PATCH /api/orders/:id`.
- **Incidente de base (2026-11-01):** Data había creado un esquema paralelo en español (`clientes`, `productos`, `pedidos`, etc., sin RLS) y cargado ahí el Caso Modelo, por fuera de las migraciones. Esas tablas ya no existen; el Caso Modelo (negocio "Moda Urbana VIP" y sus productos) quedó en las tablas del backend, pero sin un dueño con cuenta de login y con la FK de `public.users` perdida. De ahí la regla de que todo cambio de base pase por PR (migración o seed).
- **Base reparada y versionada (migraciones 0006 a 0008):** se restauró la FK `public.users → auth.users`; las 9 vistas de KPIs de Data quedaron en el repo con `security_invoker` y sin acceso anónimo; las funciones de negocio y de KPIs quedaron ejecutables solo por usuarios logueados y las de trigger por nadie de la API. Antes de esto, con la anon key (pública) se podían leer los KPIs de todos los emprendimientos.
- **Caso Modelo para QA:** `seeds/caso_modelo.sql` asigna "Moda Urbana VIP" a la cuenta de QA y carga 2 clientes ficticios; se aplicó con el email real en una copia local que no se commitea.
- **Front conectado a los endpoints nuevos (PR #153):** Configuración guarda en la base con `PATCH /api/business/:id` (el `slug` no cambia) y la página de producto muestra "Movimientos de stock" con `GET .../stock-history`. Además, una franja avisa cuando la app está en modo de prueba o faltan las claves de Supabase en `frontend/.env.local`.
- **Precios con centavos (PR #148):** el front muestra y valida precios con hasta 2 decimales, igual que la columna `numeric(10,2)`.
- **Módulo de clientes (`feature/backend-clientes`, PR #175):** `GET` (con `?search=`), `GET /:id`, `POST` y `PATCH /api/clients`. Lo armó Gian y en la revisión se agregó validación con Zod, `PATCH` en lugar de `PUT`, teléfono normalizado a dígitos, `businessId` siempre desde el token, búsqueda que no se rompe con comas ni paréntesis, y 12 tests (15 en total). Se probó contra Supabase real con un usuario logueado: crear, buscar por nombre y por teléfono, editar, teléfono repetido (409), teléfono corto (400), body vacío (400) y búsqueda con caracteres especiales.
- **Contrato Front–Backend:** se escribió una propuesta conjunta (`docs/contratos.md`) con los endpoints existentes, los pendientes y las decisiones abiertas.
- **Front conectado a clientes (PR #178):** Nuevo pedido lista y busca con `GET /api/clients`, da de alta con `POST` y manda `clientId` en el pedido. Ante un `409` busca el cliente por teléfono y ofrece usarlo. El teléfono es obligatorio y se guarda solo con dígitos.
- **Base versionada (migraciones 0009 y 0010):** la bitácora `systemLogs` (con su trigger) y las funciones de KPIs y `restock_product_variant` que Data había creado directo en Supabase quedaron en `migrations/`. Las funciones pasaron de `SECURITY DEFINER` a `SECURITY INVOKER`: antes saltaban la RLS y un usuario logueado podía pedir los KPIs de otro emprendimiento. La política de `systemLogs` quedó solo de lectura.
- **Stock inicial y confirmación sin stock (migraciones 0011 y 0012):** tipo `INITIAL` para el stock de alta, `confirmar_pedido` con revisión previa de stock (error `PT409` con los faltantes) y alerta de stock bajo con `stock <= minimumStock`. Falta la parte del backend (ver *Pendiente*).
- **Aviso de WhatsApp repetido (PR #197):** en *Nuevo pedido*, si el WhatsApp ya es de un cliente guardado, el formulario lo detecta al salir del campo, lo selecciona y lo avisa. El `409` queda de respaldo.
- **Imágenes de producto (migración 0013, 23 de noviembre):** columna `imageUrl`, bucket `product-images` versionado y permisos por carpeta de emprendimiento (`<businessId>/<archivo>`). El backend acepta `imageUrl` en `POST` y `PATCH /api/products` validando que sea del bucket y de la carpeta del emprendimiento activo, y `PATCH` pasó a validar su body. Falta la parte del front (ver *Pendiente*).