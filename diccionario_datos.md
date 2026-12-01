# 🗄️ Diccionario de Datos - Gestor Inteligente de Pedidos (MVP)

Este documento contiene la estructura física, relaciones y reglas de negocio del motor de base de datos en Supabase (PostgreSQL). Toda la arquitectura sigue un modelo **Multi-tenant** para garantizar el aislamiento absoluto de los datos por cada emprendimiento.

## 1. Tabla: `auth.users`

Tabla administrada por Supabase Auth. Almacena las cuentas utilizadas para la autenticación. No debe crearse ni modificarse manualmente.

| Columna              | Tipo de dato             | Atributos                       | Descripción / Regla de negocio                                                                |
| :------------------- | :----------------------- | :------------------------------ | :-------------------------------------------------------------------------------------------- |
| `id`                 | `uuid`                   | PK                              | Identificador único del usuario autenticado. Se utiliza para relacionarlo con `public.users`. |
| `email`              | `varchar`                | Según configuración de Supabase | Correo electrónico utilizado para la autenticación.                                           |
| `encrypted_password` | Interno de Supabase Auth | Administrado por Supabase       | Credencial de autenticación gestionada por Supabase. No se almacena en `public.users`.        |

**Relación:** `auth.users.id` → `public.users.id`.

> Nota: esta tabla pertenece a Supabase Auth. Las columnas y su administración interna dependen de Supabase; la descripción anterior es conceptual y no constituye una definición SQL para crearla.

## 2. Tabla: `public.users`

Almacena información complementaria de los usuarios autenticados. Su identificador coincide con el de `auth.users`.

| Columna     | Tipo de dato   | Atributos                   | Descripción / Regla de negocio                           |
| :---------- | :------------- | :-------------------------- | :------------------------------------------------------- |
| `id`        | `uuid`         | PK, FK, `ON DELETE CASCADE` | Identificador del usuario. Referencia a `auth.users.id`. |
| `username`  | `varchar(100)` | Opcional                    | Nombre de usuario dentro de la aplicación.               |
| `createdAt` | `timestamptz`  | NOT NULL, `DEFAULT now()`   | Fecha y hora de creación del perfil.                     |
| `isActive`  | `boolean`      | NOT NULL, `DEFAULT true`    | Indica si el perfil está activo.                         |

**Regla de negocio:** el perfil complementario se crea automáticamente mediante un trigger sobre `auth.users`, que ejecuta la función `public.handle_new_user()` después de insertar un usuario.

## 3. Tabla: `public.business`

Representa los emprendimientos gestionados por los usuarios.

| Columna     | Tipo de dato   | Atributos                         | Descripción / Regla de Negocio                                  |
| :---------- | :------------- | :-------------------------------- | :-------------------------------------------------------------- |
| `id`        | `uuid`         | PK, `DEFAULT gen_random_uuid()`   | Identificador único del emprendimiento.                         |
| `name`      | `varchar(150)` | NOT NULL                          | Nombre del emprendimiento.                                      |
| `slug`      | `text`         | NOT NULL, UNIQUE                  | Identificador textual único del emprendimiento, útil para URLs. |
| `createdAt` | `timestamptz`  | NOT NULL, `DEFAULT now()`         | Fecha y hora de creación.                                       |
| `isActive`  | `boolean`      | NOT NULL, `DEFAULT true`          | Indica si el emprendimiento está activo.                        |
| `userId`    | `uuid`         | FK, NOT NULL, `ON DELETE CASCADE` | Usuario propietario. Referencia a `public.users.id`.            |

**Relaciones:**

- `business.userId` → `users.id`.
- Un usuario puede tener varios emprendimientos.
- Cada emprendimiento pertenece a un único usuario.

## 4. Tabla: `public.products`

Contiene el catálogo de productos de cada emprendimiento.

| Columna       | Tipo de dato   | Atributos                         | Descripción / Regla de Negocio                               |
| :------------ | :------------- | :-------------------------------- | :----------------------------------------------------------- |
| `id`          | `uuid`         | PK, `DEFAULT gen_random_uuid()`   | Identificador único del producto.                            |
| `name`        | `varchar(150)` | NOT NULL                          | Nombre del producto.                                         |
| `description` | `text`         | Opcional                          | Descripción del producto.                                    |
| `category`    | `categoryEnum` | Opcional                          | Categoría del producto. Actualmente admite `INDUMENTARIA`.   |
| `createdAt`   | `timestamptz`  | NOT NULL, `DEFAULT now()`         | Fecha y hora de creación.                                    |
| `isActive`    | `boolean`      | NOT NULL, `DEFAULT true`          | Permite indicar si el producto está activo sin eliminarlo.   |
| `businessId`  | `uuid`         | FK, NOT NULL, `ON DELETE CASCADE` | Emprendimiento al que pertenece. Referencia a `business.id`. |

**Reglas de negocio:**

- Cada producto pertenece a un emprendimiento.
- Un producto puede tener múltiples variantes.
- La baja lógica puede realizarse mediante `isActive = false`.

## 5. Tabla: `public.productVariants`

Almacena las variantes comercializables de los productos, por ejemplo, un talle o un color específico.

| Columna        | Tipo de dato    | Atributos                                          | Descripción / Regla de Negocio                                      |
| :------------- | :-------------- | :------------------------------------------------- | :------------------------------------------------------------------ |
| `id`           | `uuid`          | PK, `DEFAULT gen_random_uuid()`                    | Identificador único de la variante.                                 |
| `name`         | `varchar(150)`  | NOT NULL                                           | Nombre de la variante.                                              |
| `description`  | `text`          | Opcional                                           | Descripción adicional de la variante.                               |
| `price`        | `numeric(10,2)` | NOT NULL, `CHECK (price >= 0)`                     | Precio unitario. No admite valores negativos.                       |
| `stock`        | `integer`       | NOT NULL, `DEFAULT 0`, `CHECK (stock >= 0)`        | Cantidad disponible en stock. No admite valores negativos.          |
| `minimumStock` | `integer`       | NOT NULL, `DEFAULT 0`, `CHECK (minimumStock >= 0)` | Umbral mínimo de stock para alertas de reposición.                  |
| `brand`        | `text`          | Opcional                                           | Marca del producto.                                                 |
| `sku`          | `varchar(50)`   | UNIQUE                                             | Código identificador de la variante. Si se informa, debe ser único. |
| `attributes`   | `jsonb`         | NOT NULL, `DEFAULT '{}'::jsonb`                    | Atributos variables, como talle, color o tamaño.                    |
| `createdAt`    | `timestamptz`   | NOT NULL, `DEFAULT now()`                          | Fecha y hora de creación.                                           |
| `isActive`     | `boolean`       | NOT NULL, `DEFAULT true`                           | Indica si la variante está activa.                                  |
| `productId`    | `uuid`          | FK, NOT NULL, `ON DELETE CASCADE`                  | Producto al que pertenece. Referencia a `products.id`.              |

**Reglas de negocio:**

- Cada variante pertenece a un único producto.
- El stock se gestiona por variante.
- `attributes` permite representar características variables sin crear columnas específicas para cada atributo.
- La eliminación de un producto elimina sus variantes por la regla `ON DELETE CASCADE`.

## 6. Tabla: `public.stockHistory`

Registra movimientos de stock asociados a las variantes de productos.

| Columna            | Tipo de dato        | Atributos                          | Descripción / Regla de Negocio                                                                         |
| :----------------- | :------------------ | :--------------------------------- | :----------------------------------------------------------------------------------------------------- |
| `id`               | `uuid`              | PK, `DEFAULT gen_random_uuid()`    | Identificador único del movimiento.                                                                    |
| `quantity`         | `integer`           | NOT NULL                           | Cantidad asociada al movimiento. El signo y la interpretación deben definirse en la lógica de negocio. |
| `type`             | `stockMovementType` | NOT NULL                           | Tipo de movimiento de inventario.                                                                      |
| `createdAt`        | `timestamptz`       | NOT NULL, `DEFAULT now()`          | Fecha y hora del movimiento.                                                                           |
| `productVariantId` | `uuid`              | FK, NOT NULL, `ON DELETE RESTRICT` | Variante afectada. Referencia a `productVariants.id`.                                                  |

**Reglas de negocio:**

- Los movimientos permiten mantener una trazabilidad de los cambios de stock.
- La base de datos no actualiza automáticamente `productVariants.stock` al insertar un movimiento: esa sincronización debe implementarse en el backend o mediante lógica transaccional en la base de datos.
- No se puede eliminar una variante que tenga movimientos asociados mientras exista la restricción `ON DELETE RESTRICT`.

## 7. Tabla: `public.clients`

Almacena los clientes de cada emprendimiento.

| Columna       | Tipo de dato   | Atributos                         | Descripción / Regla de Negocio                                          |
| :------------ | :------------- | :-------------------------------- | :---------------------------------------------------------------------- |
| `id`          | `uuid`         | PK, `DEFAULT gen_random_uuid()`   | Identificador único del cliente.                                        |
| `name`        | `varchar(150)` | NOT NULL                          | Nombre del cliente.                                                     |
| `phoneNumber` | `varchar(30)`  | NOT NULL                          | Teléfono o número de contacto.                                          |
| `createdAt`   | `timestamptz`  | NOT NULL, `DEFAULT now()`         | Fecha y hora de creación.                                               |
| `businessId`  | `uuid`         | FK, NOT NULL, `ON DELETE CASCADE` | Emprendimiento al que pertenece el cliente. Referencia a `business.id`. |

**Reglas de negocio:**

- Cada cliente pertenece a un emprendimiento.
- Un emprendimiento puede tener múltiples clientes.
- El teléfono se almacena como texto para admitir prefijos internacionales y formatos variados.

## 8. Tabla: `public.orders`

Registra los pedidos realizados a cada emprendimiento.

| Columna           | Tipo de dato     | Atributos                                   | Descripción / Regla de Negocio                                                                                  |
| :---------------- | :--------------- | :------------------------------------------ | :-------------------------------------------------------------------------------------------------------------- |
| `id`              | `uuid`           | PK, `DEFAULT gen_random_uuid()`             | Identificador único del pedido.                                                                                 |
| `status`          | `orderStatus`    | NOT NULL, `DEFAULT 'PENDING'`               | Estado operativo del pedido.                                                                                    |
| `origin`          | `orderOrigin`    | NOT NULL                                    | Canal por el que se recibió el pedido.                                                                          |
| `purchaseStatus` | `purchaseStatus` | NOT NULL, `DEFAULT 'PENDING'`               | Estado del cobro del pedido.                                                                                    |
| `createdAt`       | `timestamptz`    | NOT NULL, `DEFAULT now()`                   | Fecha y hora de creación.                                                                                       |
| `total`           | `numeric(10,2)`  | NOT NULL, `DEFAULT 0`, `CHECK (total >= 0)` | Importe total del pedido. La actualización a partir de los detalles debe implementarse en la lógica de negocio. |
| `businessId`      | `uuid`           | FK, NOT NULL, `ON DELETE CASCADE`           | Emprendimiento al que pertenece. Referencia a `business.id`.                                                    |
| `clientsId`       | `uuid`           | FK, NOT NULL, `ON DELETE RESTRICT`          | Cliente asociado. Referencia a `clients.id`.                                                                    |

**Reglas de negocio:**

- Cada pedido pertenece a un emprendimiento y debe tener un cliente asociado.
- El estado operativo y el estado de cobro son independientes.
- La base de datos verifica que exista el cliente, pero el esquema actual no garantiza que pertenezca al mismo emprendimiento del pedido. Esa validación debe agregarse antes de considerar completa la seguridad multi-tenant.

## 9. Tabla: `public.orderDetail`

Contiene los productos, las variantes y las cantidades correspondientes a cada pedido.

| Columna            | Tipo de dato    | Atributos                          | Descripción / Regla de Negocio                                                              |
| :----------------- | :-------------- | :--------------------------------- | :------------------------------------------------------------------------------------------ |
| `id`               | `uuid`          | PK, `DEFAULT gen_random_uuid()`    | Identificador único del detalle.                                                            |
| `quantity`         | `integer`       | NOT NULL, `CHECK (quantity > 0)`   | Cantidad solicitada. Debe ser mayor que cero.                                               |
| `unitPrice`        | `numeric(10,2)` | NOT NULL, `CHECK (unitPrice >= 0)` | Precio unitario registrado para el detalle. Permite conservar el precio aplicado al pedido. |
| `productVariantId` | `uuid`          | FK, NOT NULL, `ON DELETE RESTRICT` | Variante incluida. Referencia a `productVariants.id`.                                       |
| `orderId`          | `uuid`          | FK, NOT NULL, `ON DELETE CASCADE`  | Pedido al que pertenece el detalle. Referencia a `orders.id`.                               |

**Reglas de negocio:**

- Cada detalle corresponde a un pedido y una variante.
- Un pedido puede tener varios detalles.
- El subtotal de cada detalle se obtiene mediante `quantity × unitPrice`.
- La suma de los subtotales puede utilizarse para calcular `orders.total`, pero dicha operación no está automatizada en el esquema actual.

## 10. Tabla: `public.whatsappConfig`

Almacena los datos de configuración de la integración con WhatsApp Business para cada emprendimiento.

| Columna           | Tipo de dato | Atributos                                 | Descripción / Regla de Negocio                                                                                     |
| :---------------- | :----------- | :---------------------------------------- | :----------------------------------------------------------------------------------------------------------------- |
| `id`              | `uuid`       | PK, `DEFAULT gen_random_uuid()`           | Identificador único de la configuración.                                                                           |
| `WABA_ID`         | `text`       | NOT NULL                                  | Identificador de la cuenta de WhatsApp Business.                                                                   |
| `PHONE_NUMBER_ID` | `text`       | NOT NULL                                  | Identificador del número de teléfono asociado a la integración.                                                    |
| `ACCESS_TOKEN`    | `text`       | NOT NULL                                  | Token de acceso para la API de WhatsApp. Debe mantenerse fuera del alcance del frontend y protegerse como secreto. |
| `businessId`      | `uuid`       | FK, NOT NULL, UNIQUE, `ON DELETE CASCADE` | Emprendimiento al que pertenece la configuración. Referencia a `business.id`.                                      |

**Reglas de negocio:**

- Cada emprendimiento puede tener como máximo una configuración de WhatsApp.
- El token se almacena como texto en el esquema actual; el tipo `text` no implica cifrado.
- El acceso a esta tabla debe restringirse al backend autorizado.

## 11. Tipos enumerados (ENUM)

Los tipos enumerados limitan los valores permitidos en determinadas columnas.

### `categoryEnum`

| Valor          | Descripción                                            |
| :------------- | :----------------------------------------------------- |
| `INDUMENTARIA` | Categorías a definir por el emprendedor. |

Indumentaria es una categoria de ejemplo.

### `stockMovementType`

| Valor        | Descripción                                |
| :----------- | :----------------------------------------- |
| `RESTOCK`    | Reposición de mercadería.                  |
| `PRODUCTION` | Ingreso de unidades producidas.            |
| `LOSS`       | Pérdida de unidades.                       |
| `RETURN`     | Devolución de unidades.                    |
| `ADJUSTMENT` | Ajuste manual o corrección del inventario. |
| `SALE`       | Salida de unidades por venta.              |

### `orderOrigin`

| Valor       | Descripción                         |
| :---------- | :---------------------------------- |
| `WEB`       | Pedido recibido por el canal web.   |
| `WHATSAPP`  | Pedido recibido mediante WhatsApp.  |
| `INSTAGRAM` | Pedido recibido mediante Instagram. |

### `orderStatus`

| Valor         | Descripción                            |
| :------------ | :------------------------------------- |
| `PENDING`     | Pedido pendiente de procesamiento.     |
| `IN_PROGRESS` | Pedido en preparación o procesamiento. |
| `COMPLETED`   | Pedido completado.                     |
| `DELIVERED`   | Pedido entregado.                      |
| `CANCELLED`   | Pedido cancelado.                      |

### `purchaseStatus`

| Valor     | Descripción      |
| :-------- | :--------------- |
| `PENDING` | Cobro pendiente. |
| `PAID`    | Pedido pagado.   |

## 13. Consideraciones de seguridad y mantenimiento

- **Aislamiento multi-tenant:** las relaciones organizan los datos por emprendimiento, pero no garantizan por sí solas el aislamiento entre usuarios.
- **Row Level Security (RLS):** deben definirse políticas de acceso para todas las tablas expuestas mediante la API de Supabase.
- **Autenticación:** el registro y el inicio de sesión se gestionan mediante Supabase Auth.
- **Credenciales:** los tokens de integración no deben exponerse en el frontend.
- **Consistencia del stock:** los cambios de stock y su historial deben actualizarse de manera transaccional para evitar inconsistencias.
- **Consistencia de pedidos:** deben validarse las relaciones entre emprendimiento, cliente y variantes incluidas en cada pedido.
- **Integridad referencial:** las claves foráneas definen qué registros pueden relacionarse y cómo afectan las eliminaciones a los datos dependientes.
