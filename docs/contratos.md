# Contratos de API Front–Backend

Actualizado el 23 de noviembre de 2026 · Equipo Backend y Equipo Frontend

Este documento es el contrato único entre Frontend y Backend: qué endpoint usa cada pantalla, qué manda, qué devuelve y qué falta, para acordarlo en conjunto antes de seguir programando.

## Propósito

El contrato estaba repartido: el front lo nombraba en `docs/contratos.md`, el back lo tiene en `documentacion.md` y varios pedidos quedaron solo en mensajes. Este archivo los junta en un solo lugar.

## Cómo se usa

1. Frontend marca lo que necesita y no existe (sección *Pendientes*).
2. Backend responde en cada fila: **Aceptado**, **Cambiar** (con el motivo) o **No por ahora**.
3. Lo aceptado se implementa y pasa a *Hecho*. Si cambia algo después, se cambia primero acá.

## Estados

| Estado | Significa |
| --- | --- |
| Hecho | Existe en `develop` y el front ya lo usa o puede usarlo. |
| Propuesto | Contrato escrito por backend a partir de lo que pide el front; falta que ambos lo aprueben. |
| A decidir | Hay dos opciones y hace falta elegir (ver *Decisiones*). |
| Pedido | Front lo sumó a *Pendientes*; falta que backend proponga el contrato o responda. |

## Convenciones de la API

Toda la API responde JSON en camelCase, sin envolver (el objeto o la lista directo), y los nombres de campos van en inglés; el front los traduce en `mapeos.js`.

| Tema | Regla |
| --- | --- |
| Base URL | `http://localhost:4000/api` (variable `NEXT_PUBLIC_API_URL` en el front, sin `/api`) |
| Autenticación | Header `Authorization: Bearer <token de Supabase>` en todas las rutas salvo el healthcheck `GET /api` |
| Emprendimiento activo | Header `X-Business-Id: <id>`. Opcional si el usuario tiene un solo emprendimiento; obligatorio si tiene 2 o 3 (sin él, 400 con la lista `businesses`). Si el id no es suyo, 403. No aplica a `/business`, que solo pide estar logueado. |
| Fechas | ISO 8601 (`2026-11-01T15:00:00Z`) |
| Nombres que difieren de la base | En la API `clientId`; en la base la columna es `clientsId`. En la API `whatsappId`; en la base `whatsappMessageId`. |
| Error general | `{ "error": "mensaje" }` |
| Error de validación | 400 con `{ "error": "Datos inválidos", "details": { "campo": ["mensaje"] } }`. Si el problema es del objeto completo (por ejemplo, un `PATCH` con el body vacío), `error` trae ese mensaje en vez de "Datos inválidos". |

### Códigos de error

| Código | Cuándo |
| --- | --- |
| 400 | Datos inválidos, o falta `X-Business-Id` con varios emprendimientos |
| 401 | Token faltante, inválido o vencido |
| 403 | El usuario no tiene emprendimiento, o el `X-Business-Id` no le pertenece |
| 404 | El recurso no existe o es de otro emprendimiento |
| 409 | Registro duplicado (por ejemplo, el mismo `whatsappId` en un pedido). Se propone usarlo también para conflictos con el estado actual: falta de stock al confirmar y cambios de estado no permitidos (ver *Decisiones*, punto 7). |
| 500 | Error del servidor o de base de datos |

## Endpoints que ya existen (estado: Hecho)

Hay 24 endpoints en `develop`. El front consume 23: de clientes usa listar, buscar, crear y editar (en *Nuevo pedido* y en la pantalla de Clientes); `GET /api/clients/:id` no hace falta, porque la pantalla ya tiene la lista. El único con un límite importante es `PATCH /api/products/:id`, que no edita variantes (ver *Pendientes*).

### Emprendimientos

| Endpoint | Body | Respuesta | Front |
| --- | --- | --- | --- |
| `GET /api/business` | — | Lista de emprendimientos del usuario: `id, name, slug, isActive, whatsapp, deliveryModes, logoUrl, greetingMessage, createdAt` | `auth-supabase.js` |
| `POST /api/business` | `name` (obligatorio), `whatsapp`, `deliveryModes` (`retiro`/`envio`), `logoUrl`, `greetingMessage` | 201 con el emprendimiento creado. El `slug` se genera solo. Máximo 3 por usuario (400 al cuarto). | `auth-supabase.js` |
| `PATCH /api/business/:id` | Al menos uno de `name`, `whatsapp`, `deliveryModes`, `logoUrl`, `greetingMessage` | Emprendimiento actualizado. 404 si no es del usuario. 400 con "Mandá al menos un campo para actualizar" si el body viene vacío. El `slug` no cambia. | Conectado (PR #153), Configuración |

Reglas de validación de `name`, `whatsapp`, `deliveryModes`, `logoUrl` y `greetingMessage`: `name` hasta 150 caracteres; `whatsapp` solo dígitos, entre 10 y 13 (no se puede dejar vacío); `deliveryModes` con al menos una opción; `logoUrl` una URL válida o `null` (para quitar el logo); `greetingMessage` texto de hasta 500 caracteres, que no admite `null` (para vaciarlo se manda `""`).

### Productos y stock

| Endpoint | Body | Respuesta | Front |
| --- | --- | --- | --- |
| `GET /api/products` | — | Todos los productos, **sin variantes**. Las variantes vienen en `/active` y en `/:id`. | `catalogo-api.js` |
| `GET /api/products/active` | — | Solo los activos, ordenados por nombre | `catalogo-api.js` |
| `GET /api/products/:id` | — | Un producto con sus variantes; 404 si no es de este emprendimiento | `catalogo-api.js` |
| `POST /api/products` | `name`, `description?`, `variants[]` (mínimo 1; cada una: `name`, `price`, `stock`, `minimumStock`, `sku?`, `brand?`, `attributes?`) | 201 con el producto y sus variantes | `catalogo-api.js` |
| `PATCH /api/products/:id` | Campos de `products`: `name`, `description`, `category`, `isActive` | Producto actualizado. **No edita variantes** (ver pendientes). | `catalogo-api.js` |
| `PATCH /api/products/:id/deactivate` | — | Producto con `isActive: false` (baja lógica) | `catalogo-api.js` |
| `PATCH /api/products/variants/:variantId/stock` | `quantity` (entero distinto de 0, negativo resta), `type` (`RESTOCK`, `PRODUCTION`, `LOSS`, `RETURN`, `ADJUSTMENT`, `SALE`) | `{ variantId, stock }`. Si el stock quedara negativo en una variante con `trackStock`, 400. | `catalogo-api.js` |
| `GET /api/products/variants/:variantId/stock-history` | Query opcional: `limit` (50 por defecto, máximo 200) | Lista de `{ id, quantity, type, createdAt }`, la más nueva primero. 404 si la variante no es de este emprendimiento. | Conectado (PR #153), Movimientos de stock |

El precio de una variante se guarda con 2 decimales (`numeric(10,2)`): la API acepta centavos y el front los muestra (PR #148).

### Pedidos

| Endpoint | Body | Respuesta | Front |
| --- | --- | --- | --- |
| `GET /api/orders` | — | Pedidos con `clients(name, phoneNumber)` y `orderDetail`, más nuevos primero | `pedidos-api.js` |
| `GET /api/orders/:id` | — | Un pedido con cliente y detalle (con el nombre de la variante) | `pedidos-api.js` |
| `POST /api/orders` | `items[]` (`productVariantId`, `quantity` ≥ 1; mínimo 1), `clientId?`, `origin?` (`WEB`, `WHATSAPP`, `INSTAGRAM`; por defecto `WEB`), `whatsappId?`, `deliveryMode?` (`retiro`/`envio`), `expectedDate?`, `address?` (≤ 300), `notes?` (≤ 500) | 201 con el pedido, en estado `PENDING`. No descuenta stock. Un `whatsappId` repetido da 409. | `pedidos-api.js` |
| `PATCH /api/orders/:id` | Al menos uno de `deliveryMode`, `expectedDate`, `address`, `notes` | Pedido actualizado. No toca ítems, estado ni total. | `pedidos-api.js` |
| `PATCH /api/orders/:id/confirm` | — | Pedido en `IN_PROGRESS` más `lowStockAlert[]` con las variantes que quedaron bajo el mínimo (formato: ver pendiente 17). **Descuenta stock.** Hoy, si el stock no alcanza o el pedido no está en `PENDING`, responde 500 (ver pendiente 9). | `pedidos-api.js` |
| `PATCH /api/orders/:id/cancel` | — | Pedido cancelado. **Devuelve el stock** si ya estaba confirmado. | `pedidos-api.js` |
| `PATCH /api/orders/:id/status` | `status`: solo `COMPLETED` o `DELIVERED` | Pedido actualizado. `IN_PROGRESS` y `CANCELLED` solo se alcanzan por `/confirm` y `/cancel`, para no saltear el movimiento de stock. Hoy no valida desde qué estado se llama (ver pendiente 10). | `pedidos-api.js` |
| `PATCH /api/orders/:id/payment` | `purchaseStatus`: `PENDING` o `PAID` | Pedido actualizado | `pedidos-api.js` |

### Clientes

Reglas y formato del cliente en la sección *1. Clientes*, más abajo.

| Endpoint | Body / parámetros | Respuesta | Front |
| --- | --- | --- | --- |
| `GET /api/clients` | — | Lista de clientes del emprendimiento, ordenada por nombre. Sin clientes, `[]`. | `clientes-api.js`, *Nuevo pedido* (lista para elegir el cliente) |
| `GET /api/clients?search=texto` | `search` opcional | Igual que el anterior, pero solo los que coinciden: busca en el nombre (cualquier texto, sin distinguir mayúsculas) y en el teléfono (solo con los dígitos: `+54 11` busca `5411`). Sin coincidencias, `[]`. | `clientes-api.js`: después de un 409, busca el cliente por teléfono para ofrecer usarlo |
| `GET /api/clients/:id` | — | Un cliente; 404 si no existe o es de otro emprendimiento | Sin uso: la pantalla de Clientes trabaja con la lista |
| `POST /api/clients` | `name`, `phoneNumber` (obligatorios), `address?`, `notes?` | 201 con el cliente creado | `clientes-api.js`: *Nuevo pedido* → Cliente nuevo (nombre y WhatsApp) y Clientes → Nuevo cliente (también dirección y observaciones) |
| `PATCH /api/clients/:id` | Al menos uno de `name`, `phoneNumber`, `address`, `notes` | 200 con el cliente actualizado. 404 si no es de este emprendimiento. | `clientes-api.js`, Clientes → Editar (nombre, WhatsApp, dirección y observaciones; vacío se manda como `null`) |

Con esto el front ya puede mandar `clientId` en `POST /api/orders`, y los pedidos dejan de guardarse sin cliente.

## Pendientes con contrato propuesto

Faltan 18 cosas; las filas ya hechas (1, 2, 4 y 22) quedan como registro, y la 23 (bandeja de WhatsApp) está hecha en una rama de backend que todavía no tiene PR. Las filas 16 y 17 las sumó Front el 9 de noviembre, las 18 a 21, el 24 de noviembre (#208), y la 22, el 25 de noviembre. Las que más pesan para la demo son editar variantes (fila 3), los errores de stock y de estado en pedidos (filas 9 y 10) y los pedidos por WhatsApp (fila 14); el resto son chicas o pueden esperar. En la columna *Respuesta de Backend* se anota Aceptado, Cambiar o No por ahora.

| # | Pendiente | Qué bloquea hoy en el front | Prioridad | Estado | Respuesta de Backend |
| --- | --- | --- | --- | --- | --- |
| 1 | `/api/clients` (listar, buscar, crear, editar) | — | Alta | Hecho | Aceptado. En `develop` (PR #175), conectado en el front (PR #178). |
| 2 | `PATCH /api/business/:id` | — | Media | Hecho | Aceptado. En `develop` (PR #149), conectado en el front (PR #153). |
| 3 | Editar variantes: `PATCH /api/products/variants/:variantId`, `POST /api/products/:id/variants` y `PATCH /api/products/variants/:variantId/deactivate` | Solo se puede cambiar nombre, descripción y stock; precio, stock mínimo y variantes no (el front avisa que todavía no está disponible) | Media | Propuesto | Aceptado. En desarrollo (rama `feature/backend-variantes`), con los topes de la sección 3. |
| 4 | `GET /api/products/variants/:variantId/stock-history` | — | Baja | Hecho | Aceptado. En `develop` (PR #150), conectado en el front (PR #153). |
| 5 | Fecha de cada cambio de estado del pedido (#107): tabla de historial o columnas `confirmedAt`, `completedAt`, `deliveredAt`, `cancelledAt` | El detalle muestra "cuándo se recibió" en lugar de la línea de tiempo | Baja | A decidir | Pendiente: primero se revisa `systemLogs` (ver decisión 6). |
| 6 | Resumen del Inicio (`GET /api/dashboard/summary`, #137 a #139) | Nada: el front calcula los KPIs con `/orders` y `/products`; con muchos pedidos se pondrá lento | Baja | A decidir | Después del MVP. El criterio de venta (#130) ya está acordado con Data (20 de noviembre); falta que ajusten las vistas (ver decisión 5). |
| 7 | Imagen de producto (`imageUrl` + Storage) | Sin fotos en el catálogo; tampoco se puede subir el logo del emprendimiento | Baja | Propuesto | Aceptado, después de las filas 3, 9 y 10. La migración 0013 agrega `products."imageUrl"` y versiona el bucket `product-images` con sus permisos por emprendimiento. La 0013 está aplicada y verificada en Supabase (23 de noviembre). El backend ya acepta y valida `imageUrl` (PR a develop); falta el front (subir el archivo). |
| 8 | Origen `FERIA` en pedidos | No se puede registrar una venta de feria como tal | Baja | Propuesto | Aceptado. Migración para sumar `FERIA` al enum de origen. Sin esto, las métricas de canales no incluyen ferias. |
| 9 | Confirmar un pedido sin stock | Nada: el front ya lee el 409 con `shortages` y muestra "Te quedan X unidades de Y". Mientras llegue 500, vuelve a revisar el stock con datos frescos | Media | Propuesto | Aceptado. 409 con `shortages`. La migración 0012 (en `develop`) hace que la base falle con ese detalle; falta el cambio del backend que lo devuelva como 409. |
| 10 | Cambios de estado sin saltear pasos (#120, #121) | `PATCH /orders/:id/status` acepta `COMPLETED` o `DELIVERED` desde cualquier estado; un pedido sin confirmar puede quedar entregado sin descontar stock | Media | Propuesto | Aceptado. 409 si el estado de origen no corresponde. |
| 11 | Stock inicial en el historial (#42) | El historial no coincide con el stock actual hasta que backend guarde el movimiento. El front ya muestra `INITIAL` como "Stock inicial" | Baja | Propuesto | Aceptado con el tipo `INITIAL`. La migración 0011 (en `develop`) lo agrega; falta que el backend lo guarde al dar de alta. `PATCH .../stock` no lo acepta. |
| 12 | Productos "a pedido": aceptar `trackStock` al crear | `POST /api/products` descarta `trackStock`; no se pueden crear productos que no controlan stock | Baja | Propuesto | Aceptado. Va en el PR de variantes. |
| 13 | Validar `PATCH /api/products/:id` | — (el front manda solo `name`, `description` o `isActive`) | Media | Propuesto | Aceptado. Va en el PR de variantes. |
| 14 | Pedidos por WhatsApp (#27, #75 a #78) | El front marca "Información faltante", pero la rama `feature/backend-whatsapp` todavía no crea el pedido | Alta | A decidir | A decidir entre todos: mensaje de formato fijo o conversación guiada. Sin esa decisión no se puede avanzar. |
| 15 | Ingresar con Google | El botón avisa "muy pronto" | Baja | A decidir | Es configuración de Supabase Auth, sin código de backend |
| 16 | `GET /api/products` con variantes | Nada grave: el catálogo pide `/products`, `/active` y después cada producto pausado de a uno (con 10 pausados, 12 llamadas) | Baja | Pedido | Aceptado. Siempre incluye las variantes activas, sin parámetro. Ver sección 16 y 17. |
| 17 | `lowStockAlert` en el formato de la API | Nada: el front ya avisa qué quedó con stock bajo al confirmar, y entiende el formato de hoy (snake_case) y el acordado (camelCase) | Baja | Pedido | Aceptado. camelCase y criterio `stock <= minimumStock`. El criterio ya está en la migración 0012 (en `develop`); falta mapear a camelCase en el backend. |
| 18 | Link público de seguimiento del pedido (#208) | En "¡Pedido creado!", "Compartir link de seguimiento" queda deshabilitado ("Todavía no está disponible") | Baja | Pedido | — |
| 19 | Email e Instagram del cliente, con al menos un contacto (#208) | Nuevo pedido y Clientes piden solo nombre y WhatsApp; "Enviar por mail" abre el correo sin destinatario | Media | Pedido | — |
| 20 | Tipo de venta: compra de stock o por encargo (#208) | Nuevo pedido no lo muestra | Baja | A decidir | — |
| 21 | Modos de entrega "retiro por feria" y "entrega en persona" (#208) | Nuevo pedido muestra solo retiro en el local y envío a domicilio | Baja | Pedido | — |
| 22 | Asistente IA: respuestas `message` y `data` de `POST /api/assistant` (#216) | Nada: la pantalla muestra el texto o arma tarjetas con los datos | Media | Hecho | Hecho en #216 |
| 23 | Bandeja de WhatsApp: `/api/inbox` (rama `feature/backend-bandeja-whatsapp-ia`) | La pantalla WhatsApp avisa que la bandeja no está conectada hasta que esa rama entre a develop | Alta | Hecho en la rama | Falta el PR |

### 1. Clientes (hecho)

Módulo de clientes  (rama `feature/backend-clientes`, PR #175), con la validación, el `PATCH`, la normalización del teléfono, la búsqueda segura y los tests agregados en la revisión de backend. Cada cliente pertenece a un emprendimiento: nadie ve ni modifica los de otro. La ruta es **`/api/clients`**, como el resto de la API (el mock del front decía `/api/clientes`). Todas las rutas llevan `Authorization` y, si el usuario tiene 2 o 3 emprendimientos, `X-Business-Id` (ver *Convenciones*). Los endpoints están en la tabla *Clientes* de la sección *Hecho*.

El front ya lo conectó en Nuevo pedido (PR #178): usa `/api/clients`, `PATCH` en lugar de `PUT` y muestra el teléfono tal como lo guarda la API (solo dígitos).

Un cliente se devuelve como `{ id, name, phoneNumber, address, notes, createdAt }` (más `businessId`, que el front no necesita).

Reglas:

- **Teléfono:** se guarda solo con dígitos, de 8 a 15. `+54 9 11 5555-0101` queda `5491155550101`. El front lo muestra y lo busca así. Conviene mandarlo siempre con código de país y de área, como llega de WhatsApp (`5491155550101`): el backend valida solo la cantidad de dígitos y no completa números, así que `1155550101` y `5491155550101` serían dos clientes distintos. Esa regla la sostiene el front, que ya la pide en el formulario.
- **Largos:** `name` hasta 150 caracteres, `address` hasta 300, `notes` hasta 500. `address` y `notes` aceptan `null` para borrarlos.
- **Teléfono repetido:** si ya existe en ese emprendimiento, 409 con `{ "error": "Registro duplicado" }`, tanto al crear como al editar. Ahí el front ofrece "usar el cliente existente" (buscándolo por teléfono). Desde el PR #197, el front además lo detecta al salir del campo WhatsApp: pasa solo a "Cliente guardado" con ese cliente seleccionado y lo avisa. El 409 queda de respaldo, por si el cliente se creó después de cargar la lista.
- **Editar:** se modifican solo los campos enviados. Con el body vacío, 400 con "Mandá al menos un campo para actualizar". La edición es `PATCH` y no `PUT`, como el resto de la API.
- **Campos que no se modifican:** `id`, `businessId` y `createdAt`. Si el front los manda, se ignoran sin dar error. El `businessId` sale siempre del token.
- **Errores de validación:** 400 con `{ "error": "Datos inválidos", "details": { "campo": ["mensaje"] } }`.
- **Límite conocido:** un `:id` que no es un UUID válido devuelve 500 en lugar de 404 (pasa igual en productos y pedidos). El front siempre usa ids que vienen de la API, así que no debería darse.

### 2. Editar emprendimiento (hecho)

`PATCH /api/business/:id` acepta cualquier subconjunto (al menos un campo) de lo que acepta el `POST`: `name`, `whatsapp`, `deliveryModes`, `logoUrl`, `greetingMessage`. Devuelve el emprendimiento actualizado, y 404 si no es del usuario. **El `slug` no cambia al renombrar**, porque es parte del link público (el mock del front lo recalculaba).

Subir un logo nuevo todavía no se puede: falta Storage (ver pendiente 7) y `express.json()` acepta pedidos de hasta 100 KB.

### 3. Editar variantes

Hoy `PATCH /api/products/:id` solo toca la tabla de productos. Se propone:

| Endpoint | Body | Respuesta |
| --- | --- | --- |
| `PATCH /api/products/variants/:variantId` | Al menos uno de `name`, `price`, `minimumStock`, `sku`, `brand`, `description`, `attributes`, `trackStock`, `isActive` | Variante actualizada |
| `POST /api/products/:id/variants` | Los mismos campos que una variante al crear el producto | 201 con la variante |
| `PATCH /api/products/variants/:variantId/deactivate` | — | Variante con `isActive: false` (baja lógica) |

El **stock no se edita acá**: sigue siendo solo por `.../stock`, para que cada cambio quede en el historial; si se manda, se ignora. "Quitar" una variante es la baja lógica (`/deactivate`, igual que en productos), porque los pedidos viejos la referencian: una variante dada de baja deja de listarse en el catálogo y no se puede usar en pedidos nuevos (400). El `PATCH` también acepta `isActive` para reactivarla. Un `sku` vacío se guarda como "sin sku", y un `sku` repetido responde 409.

**Topes de validación** (para los formularios del front, que tienen que mostrar los mismos límites):

| Dato | Tope |
| --- | --- |
| Stock, stock mínimo, ajuste de stock y cantidad por ítem de un pedido | Hasta 100.000 unidades |
| Precio de una variante | Mayor que 0, hasta $10.000.000 y con 2 decimales como máximo |
| `sku` | Hasta 50 caracteres |

### 4. Historial de stock (hecho)

`GET /api/products/variants/:variantId/stock-history?limit=50` devuelve una lista de `{ id, quantity, type, createdAt }`, la más nueva primero. Los `type` son los de `.../stock`, más `INITIAL` cuando se implemente la fila 11. Hasta entonces, el stock inicial de una variante no figura como movimiento, y los productos ya cargados no lo van a tener.

### 5 al 8. Para más adelante

- **Historial de estados:** hoy no existe la tabla (el front la llama `orderStatusLogs`). Habría que crearla y que `GET /api/orders/:id` devuelva `statusLogs: [{ status, createdAt }]`. El front propuso una alternativa más simple: columnas `confirmedAt`, `completedAt`, `deliveredAt` y `cancelledAt` en `orders`. Antes de elegir, hay que revisar si `systemLogs` y el trigger `fn_log_order_status_change` (de Data) ya guardan los cambios de estado. Ver *Decisiones*.
- **Dashboard:** si se decide hacerlo en backend, `GET /api/dashboard/summary?period=today|week|month` con la forma que hoy calcula `services/dashboard.js` (ventas con variación, pedidos de hoy y activos, cobros pendientes, más vendidos, stock bajo). El front pidió `GET /api/dashboard?periodo=hoy|semana|mes`; se mantiene el nombre en inglés por la convención de la API. El criterio de venta (#130) ya está acordado con Data (ver *Decisiones*); falta que ajusten las vistas. Data ya dejó vistas en la base que cubren buena parte: ventas por mes (`view_kpi_monthly_revenue_evolution`), canales (`kpi_orders_by_origin`, `view_kpi_monthly_volume_by_origin`), reposición (`kpi_critical_stock`, `view_kpi_critical_replenishment`, `view_kpi_reorder_alerts`), ventas por rubro (`view_kpi_top_categories_sales`), embudo por origen (`view_kpi_order_funnel_by_origin`) y operación diaria (`view_daily_operation_dashboard`). Ningún endpoint las usa todavía. Hoy "más vendidos" existe por rubro y no por producto, y los canales no incluyen ferias hasta que exista el origen `FERIA`.
- **Imagen:** el emprendedor sube la foto de cada producto desde el dashboard. La migración 0013 deja lista la base: columna `products."imageUrl"` y bucket `product-images` (público, máximo 5 MB, solo JPG, PNG y WebP). Cada emprendimiento tiene su carpeta, que se llama como su id (`<businessId>/<archivo>`), y un usuario logueado solo puede subir, ver, reemplazar y borrar archivos de las carpetas de sus emprendimientos; ver la imagen por su URL pública no pide permiso. El flujo:
  1. El front sube el archivo a `product-images` con la sesión del usuario, en `<businessId>/<nombre único>.<extensión>`.
  2. El front manda la URL pública resultante en `imageUrl`, en `POST` y `PATCH /api/products`.
  3. El backend valida que la URL sea de ese bucket y de la carpeta del emprendimiento activo, para que nadie guarde una URL cualquiera. Responde `400` con el detalle en `details.imageUrl` si la URL: no es `https`, no es del bucket `product-images`, es de la carpeta de otro emprendimiento, no termina en `.jpg`, `.jpeg`, `.png` o `.webp` (se acepta en mayúsculas), tiene `..`, parámetros o caracteres codificados, o supera los 500 caracteres. Se acepta una subcarpeta dentro de la del emprendimiento.
  4. Para quitar la foto, `PATCH /api/products/:id` con `{ "imageUrl": null }`. El campo es opcional: sin él, el producto se crea o se edita igual que antes.

  Lo mismo desbloquea subir el logo del emprendimiento, que puede usar la misma carpeta. El backend ya está; falta el front.
- **FERIA:** sumar `FERIA` al enum de origen, y aceptarlo en `POST /api/orders`.

### 9 y 10. Errores de stock y de estado en pedidos

**Confirmar sin stock.** Con la migración 0012, `confirmar_pedido` revisa el stock antes de descontar (solo variantes con `trackStock`). Si alguna no alcanza, no cambia nada y falla con el código `PT409`, el mensaje `No hay stock suficiente` y la lista en `details`. Falta que el backend lo traduzca: cuando lo haga, `PATCH /api/orders/:id/confirm` responde 409 y no cambia nada:

```json
{ "error": "No hay stock suficiente", "shortages": [{ "variantId": "…", "requested": 5, "available": 2 }] }
```

La lista se llama `shortages` y sus campos `requested` y `available`, para mantener la API en inglés (el front sugirió `faltantes`, `pedido` y `disponible`). Con el `variantId`, el front arma "Te quedan X unidades de Y" a partir del catálogo. Para eso tiene que leer `shortages` del cuerpo de la respuesta: hoy `ErrorDeApi` en `services/api.js` solo conserva `details`, así que hay que guardar también esa lista. Confirmar un pedido que no está en `PENDING` también responde 409 ("El pedido está en X y no se puede confirmar"), no 500.

**Cambios de estado.** `PATCH /api/orders/:id/status` acepta `COMPLETED` solo desde `IN_PROGRESS` y `DELIVERED` solo desde `COMPLETED`. En cualquier otro caso, 409 con `"El pedido está en X y no puede pasar a Y"`.

### 11 al 15. Para más adelante

- **Stock inicial en el historial (#42):** al crear el producto o agregar una variante, se guarda un movimiento por cada variante que controla stock y arranca con unidades. Se usa el tipo nuevo `INITIAL`, como pidió el front: el alta no es una reposición, y con `RESTOCK` las métricas de reposiciones saldrían infladas y después no se podrían separar. La migración 0011 (en `develop`) agrega el valor al tipo `stockMovementType`; falta que el backend lo guarde. `PATCH .../stock` no acepta `INITIAL`, porque solo se genera al dar de alta. Del lado del front es mapear un valor (la etiqueta "Stock inicial" ya existe).
- **`trackStock` al crear:** aceptar `trackStock` en cada variante de `POST /api/products`, con `true` por defecto.
- **Validar la edición de productos:** esquema que acepte solo `name`, `description`, `category` e `isActive` (ver *Decisiones*, punto 4).
- **WhatsApp:** el front espera que el pedido se cree con `origin: "WHATSAPP"` y que lo que no se pudo leer quede vacío para que lo marque "Información faltante". Ojo: `POST /api/orders` hoy exige al menos un ítem, así que un mensaje que no se pudo interpretar necesitaría un camino propio. Depende de la decisión de diseño del mensaje (formato fijo o conversación guiada).
- **Ingresar con Google:** se habilita el proveedor en Supabase Auth con credenciales de Google Cloud; el front ya tiene el botón.

### 16 y 17. Catálogo con variantes y aviso de stock bajo

**`GET /api/products` con variantes.** Trae `productVariants(*)`, como `/active` y `/:id`, siempre y sin parámetro. Incluye las variantes activas: las dadas de baja no se listan (ver sección 3). Así el catálogo se arma con una sola llamada; hoy pide cada producto pausado por separado, que es la "llamada extra" de la decisión 5. Si el front necesita ver las variantes dadas de baja (por ejemplo, para reactivarlas), se habla antes de implementarlo.

**`lowStockAlert`.** Hoy sale tal cual de `fn_items_bajo_stock`, en snake_case: `product_variant_id`, `variant_name`, `stock_actual`, `stock_minimo`. Se mapea en `orderService` al formato del resto de la API:

```json
{ "lowStockAlert": [{ "variantId": "…", "name": "Rojo", "stock": 2, "minimumStock": 3 }] }
```

El criterio es el mismo que usa el front en el Inicio, Reportes y el catálogo: hay stock bajo cuando el stock está en o bajo el mínimo (`stock <= minimumStock`). La función usa `<`, así que una variante que queda justo en el mínimo no aparece; se corrigió en la migración 0012 (en `develop`). Con esto el front puede avisar "Quedan pocas unidades de X" al pasar un pedido a preparación.

**Estado de stock (semáforo del dashboard).** No hay notificaciones de stock bajo: el aviso es en pantalla, con el semáforo del dashboard y el `lowStockAlert` al confirmar un pedido. Para que Front, Data y Backend usen la misma regla, se toma la de la vista `view_kpi_reorder_alerts`:

| Color | Cuándo |
| --- | --- |
| Rojo | `stock <= minimumStock` |
| Amarillo | `stock` hasta `ceil(minimumStock × 1,2)` (el mínimo más 20 %, redondeado hacia arriba) |
| Verde | `stock` por encima de eso |

Las variantes con `trackStock = false` o dadas de baja no entran. El rojo coincide con el criterio del `lowStockAlert`. Con la fila 16, el front tiene los datos para calcularlo sin un endpoint nuevo.

### 18 al 21. Nuevo diseño de Nuevo pedido (#208)

Front las sumó el 24 de noviembre. El issue #208 tiene el detalle y los ejemplos JSON; la respuesta va ahí y en cada fila.

- **Link de seguimiento:** columna `trackingToken` en `orders` (aleatoria, no el `id` ni el `orderNumber`), devuelta en `POST` y `GET /api/orders/:id`, y un `GET /api/public/orders/:token` sin sesión que devuelve solo lo que ve el cliente: emprendimiento, número, estado, ítems, total, cobro, modo y fecha de entrega. Sin teléfono, dirección ni notas. 404 si el token no existe.
- **Contactos del cliente:** `email` e `instagram` opcionales en `clients`, y `phoneNumber` también opcional, con al menos uno de los tres (400 con `details` si no hay ninguno). Lleva migración por el NOT NULL de la #51.
- **Tipo de venta:** antes, decidir si va por pedido o por ítem. Si "por encargo" significa no descontar stock, quizás alcanza con la fila 12. Si va por pedido: `saleType: "STOCK" | "ON_DEMAND"` en `POST /api/orders`.
- **Modos de entrega:** sumar `feria` y `en_persona` a `deliveryMode` (pedido y emprendimiento). Se cruza con la fila 8, que trata la feria como origen: hay que elegir una de las dos.

Sin backend ya funcionan el comprobante (WhatsApp o copiar), "Enviar por mail" (abre el correo con el resumen) y el horario, que entra en `expectedDate`.

### 22. Asistente IA (hecho, #216)

Backend lo implementó en #216. `POST /api/assistant` recibe `{ "message": "..." }` (de 1 a 2000 caracteres) y responde de dos formas:

- `{ "type": "message", "message": "..." }`: una respuesta en texto, sin consultar datos. Gemini la escribe con un poco de Markdown (negritas y viñetas), y el front la muestra con ese formato.
- `{ "type": "data", "results": [{ "function", "message", "data" }] }`: backend hizo una o más consultas (`obtenerProductos`, `obtenerClientes` u `obtenerPedidos`) con el emprendimiento activo. `data` viene tal cual de la base: productos con `productVariants`, clientes, y hasta los últimos 50 pedidos con `clients` y `orderDetail`.

Qué hace el front (pantalla de la barra lateral → "Conectá con tus clientes" → Asistente IA):

- **Con `data` arma tarjetas:**
  - productos con su stock;
  - clientes con su contacto;
  - pedidos con su etapa y su cobro, más cuánto falta cobrar y qué producto salió más.

  El resumen de arriba de cada tarjeta lo calcula con `data`. De una herramienta que todavía no conoce, muestra el `message`.
- **Errores:** si es un 400 (mensaje vacío o muy largo), muestra el motivo; si es un 500, un aviso amable.
- **Privacidad:** avisa que la pregunta va a Gemini y que los datos del emprendimiento no se le mandan.

Para tener en cuenta:

- El `message` de `obtenerPedidos` trae saltos de línea y la sangría del código, y el de `obtenerClientes` dice "1 clientes". Como el front arma su propio resumen, eso no se ve.
- La API todavía no arranca sin `GEMINI_API_KEY` (`config/gemini.js` corta el arranque). En Render ya está cargada.

### 23. Bandeja de WhatsApp (rama `feature/backend-bandeja-whatsapp-ia`)

Backend la armó el 26 de noviembre (`docs/bandeja-whatsapp-ia.md` en esa rama): la IA lee los mensajes de WhatsApp, arma el pedido en Recibidos (con origen `WHATSAPP`) y le contesta al cliente. La pantalla **WhatsApp** (`/bandeja`) usa:

| Función del front (`services/bandeja.js`) | Endpoint | Qué muestra |
| --- | --- | --- |
| `obtenerConversaciones` | `GET /api/inbox/conversations` (y `?unread=true` para el número del menú) | La lista de charlas: contacto, último mensaje, sin leer, etapa y si responde la IA |
| `obtenerMensajes` | `GET /api/inbox/conversations/:id/messages` | La charla, del más viejo al más nuevo (se vuelve a pedir cada 10 s) |
| `obtenerPedidosDeConversacion` | `GET /api/inbox/conversations/:id/orders` | Los pedidos del cliente en la ficha |
| `actualizarConversacion` | `PATCH /api/inbox/conversations/:id` | Marcar leída, prender o apagar la IA, la etapa y las notas |
| `enviarMensaje` | `POST /api/inbox/conversations/:id/messages` | Contestarle al cliente: solo hasta 24 h después de su último mensaje; apaga la IA |

Para tener en cuenta:

- Si `/api/inbox` todavía no existe (404 "Ruta no encontrada"), la pantalla avisa que la bandeja no está conectada.
- Los pedidos de la ficha no traen el número (`orderNumber`). Se muestran con la fecha y abren su detalle en Pedidos. Sumarlo al `select` sería un cambio chico.

## Decisiones a tomar en conjunto

Hay 7 puntos donde Backend recomienda una opción y Front tiene que confirmar si le sirve. Los puntos 1 a 3 ya están implementados así; los puntos 4 a 7 todavía no. El 9 de noviembre Front respondió los 7 en la columna *Respuesta de Front*: elige la misma opción que Backend en todos, y en el 2, el 5 y el 6 suma un pedido. Backend cierra cada uno en la última columna: el 4 y el 7 se cierran con los PRs de variantes y de pedidos, y el 5 y el 6 siguen abiertos.

| # | Tema | Opciones | Recomendación de Backend | Respuesta de Front | Cierre de Backend |
| --- | --- | --- | --- | --- | --- |
| 1 | Teléfono repetido en clientes | Permitir duplicados, o rechazar con 409 dentro del mismo emprendimiento | Rechazar con 409. Ya existe la restricción única `(businessId, phoneNumber)` (migración 0003): la base ya rechaza el duplicado y la API lo traduce a 409. El front ofrece "usar el cliente existente". (Implementado así.) | De acuerdo. Ante el 409, el front busca el cliente por teléfono y ofrece "Usar a X" en *Nuevo pedido*. | Cerrada. Implementado. Desde el PR #197 el front además lo detecta al salir del campo WhatsApp. |
| 2 | Formato del teléfono | Guardar tal cual, o solo dígitos como en `business.whatsapp` | Solo dígitos, así la búsqueda y el cruce con WhatsApp funcionan. (Implementado así.) | De acuerdo, con un agregado: guardarlo siempre con código de país y de área, como llega de WhatsApp (`5491155550101`). Si no, `1155550101` y `5491155550101` quedan como dos clientes distintos y el cruce con WhatsApp falla. El front ya lo pide así en el formulario. | Cerrada. Implementado. La regla del código de país la sostiene el front: el backend valida de 8 a 15 dígitos y no completa números. |
| 3 | `slug` al renombrar el emprendimiento | Recalcular, o dejarlo fijo | Dejarlo fijo: es el link público y recalcularlo lo rompe. (Implementado así.) | De acuerdo. El front no lo recalcula, tampoco en el modo de prueba. | Cerrada. Implementado. |
| 4 | Qué campos acepta `PATCH /api/products/:id` | Cualquier columna (hoy), o solo `name`, `description`, `category`, `isActive` | Solo esos cuatro, con validación. Hoy el body va directo a la base sin filtrar. | De acuerdo, y conviene hacerlo pronto: hoy se puede mandar cualquier columna. El front manda solo `name`, `description` e `isActive`; no usa `category`. | Cerrada. Va en el PR de variantes. |
| 5 | Dashboard | Que lo siga calculando el front, o un endpoint en backend | Front para la demo del MVP. El endpoint viene después: hoy el front hace una llamada extra por cada producto pausado. Las vistas `kpi_*` de Data ya respetan los permisos de cada usuario (migración 0007), pero el front todavía no las usa. | De acuerdo: el front sigue calculando con `/orders` y `/products` (`services/dashboard.js`), y cuando exista el endpoint se cambia solo ese archivo. La llamada extra por producto pausado es del catálogo y se resuelve aparte (pendiente 16). Antes del endpoint hay que cerrar #130: hoy el front cuenta como venta todo pedido no cancelado, incluido `PENDING` (Recibido). | Cerrada: el front calcula para el MVP. El #130 se acordó el 20 de noviembre (ver más abajo). |
| 6 | Historial de estados del pedido | Crear la tabla y registrar cada cambio, columnas de fecha en `orders` (propuesta del front), o dejarlo para después del MVP | Después del MVP: requiere migración y tocar `confirmar_pedido` y `cancelar_pedido`. Si se hace antes, las columnas de fecha son lo más simple. Primero revisar `systemLogs`, que podría ya tenerlo. | Revisar `systemLogs` ahora, antes de decidir: la tabla y el trigger `fn_log_order_status_change` ya existen en la base (sin versionar). Si guardan cada cambio con su fecha, alcanza con devolverlos en `GET /api/orders/:id`, y la línea de tiempo (#107) sale sin tabla nueva y sin tocar `confirmar_pedido`. Si no, de acuerdo con dejarlo para después del MVP; si se adelanta, columnas de fecha. | Abierta: Backend está revisando `systemLogs` y se informa el resultado. |
| 7 | Código de error para falta de stock y estado no permitido | 400 (dato inválido) o 409 (conflicto con el estado actual) | 409, porque el pedido en sí está bien armado y lo que cambió es el estado del stock o del pedido. Es lo que sugirió el front. | De acuerdo con 409 y con `requested` y `available`: con el `variantId`, el front arma "Te quedan X unidades de Y" a partir del catálogo. Un detalle: para seguir la convención en inglés, `faltantes` podría llamarse `shortages`. | Cerrada. 409 con `shortages`. |

### #130: qué cuenta como venta

Estado: criterio acordado con Data el 20 de noviembre. Falta que Data ajuste las vistas y que el front cambie el cálculo.

**Criterio acordado:** una venta es un pedido confirmado (`IN_PROGRESS`, `COMPLETED` o `DELIVERED`), porque recién ahí se descuenta el stock. Un `PENDING` es un pedido recibido que todavía no se aceptó y no cuenta. Lo cobrado se mide aparte, con `purchaseStatus = PAID`.

Así estaban las cuentas antes del acuerdo, y lo que cambia en cada una:

| Dónde | Qué cuenta hoy | Qué cambia |
| --- | --- | --- |
| Front (Inicio y Reportes) | Todo pedido no cancelado, incluido `PENDING` | Pasa a contar solo `IN_PROGRESS`, `COMPLETED` y `DELIVERED` |
| `view_daily_operation_dashboard` (ingresos del día) | Solo `COMPLETED` y `DELIVERED` | Suma también `IN_PROGRESS`. Lo cobrado ya está aparte (`total_collected_today`, con `PAID`) |
| `view_kpi_top_categories_sales`, `kpi_orders_by_origin`, `view_kpi_monthly_volume_by_origin` y `view_kpi_monthly_revenue_evolution` | Todo lo que no sea `CANCELLED`, incluido `PENDING` | Dejan de contar `PENDING` |

Los ajustes de las vistas los define Data y se versionan en una migración, con PR, antes de aplicarse en Supabase. Si cambia el nombre de alguna columna, se anota acá. Hasta que se ajusten, los números del dashboard y de las vistas siguen sin coincidir. Todas las vistas cuentan por fecha de creación del pedido (`createdAt`), no por fecha de confirmación; esa fecha todavía no existe en la base (fila 5).

## Cómo mantenemos este contrato

El contrato vive en este archivo (`docs/contratos.md`) y cualquier cambio de API se discute acá antes de programar.

1. **Pedir:** Front abre un issue con el endpoint, lo que manda y lo que espera recibir (un ejemplo JSON alcanza) y agrega una fila a *Pendientes*.
2. **Responder:** Backend contesta en el issue y en la fila: Aceptado, Cambiar (con motivo) o No por ahora.
3. **Implementar:** el PR de backend enlaza el issue e incluye la migración si toca la base. Nada se cambia directo en Supabase.
4. **Pasar a Hecho:** cuando el PR está en `develop`, la fila pasa a *Hecho* y Front reemplaza el aviso "no disponible" por la llamada real.
5. **Cambiar algo que ya existe:** se edita primero este contrato, se avisa a Front y recién después se toca el código.

### Qué es "hecho" para un endpoint

- Está en `develop` y se probó con un usuario real (no con datos de prueba cargados a mano).
- Tiene validación de entrada y errores en el formato de este documento.
- `documentacion.md` y `docs/contratos.md` están actualizados.
- El front lo consume y se vio funcionar de punta a punta.

## Historial de cambios

| Fecha | Qué cambió |
| --- | --- |
| 9 de noviembre | Front respondió las 7 decisiones. Se sumaron las filas 16 y 17. |
| 19 de noviembre | Respuestas de Backend en los pendientes. Migraciones 0011 y 0012 (filas 9, 11 y 17): la base ya revisa el stock al confirmar, tiene el tipo `INITIAL` y usa `stock <= minimumStock`. Aviso de WhatsApp repetido al salir del campo (#197). |
| 23 de noviembre | Migración 0013 aplicada y verificada en Supabase (columna, bucket y 4 políticas). Backend de imágenes (fila 7): `POST` y `PATCH /api/products` aceptan `imageUrl` con validación; `PATCH` ahora solo acepta `name`, `description`, `category`, `isActive` e `imageUrl`, y da `400` con el body vacío. Falta el front. |
| 20 de noviembre | #130 acordado con Data: una venta es un pedido en `IN_PROGRESS`, `COMPLETED` o `DELIVERED`, y lo cobrado se mide aparte con `PAID`. Migración 0013 para las imágenes de producto (fila 7): `imageUrl`, bucket `product-images` y permisos por emprendimiento. |