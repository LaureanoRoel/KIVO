# Kivo

**Kivo es un gestor de pedidos, ventas y stock** para emprendedores que venden por WhatsApp, Instagram o en persona.
Junta en un solo lugar los pedidos, los clientes, el catálogo, los cobros y las entregas.

> **Demo en línea:** <https://kivo-pedidos.vercel.app>. La API está en Render, en el plan gratis: si nadie la usó
> en 15 minutos, la primera carga tarda cerca de un minuto.

## Sobre el proyecto

Soy Laureano Roel y formé parte del Equipo 8 de InnovaLab. Hicimos Kivo entre siete personas de frontend, backend,
UX/UI, data y QA, y **yo me encargué del frontend**. Este repositorio es una copia de la versión final que publiqué
para mi portfolio. El repositorio del equipo es privado.

Partimos de un problema común: quien vende por mensajes suele anotar los pedidos en papel, en el celular o en el
mismo chat. Así se pierden pedidos, se vende lo que ya no hay y no se sabe quién debe plata. Buscamos resolverlo con
una herramienta simple, que se pudiera usar en el día a día desde el celular o la computadora.

## El MVP

El objetivo era cubrir el recorrido completo de un emprendimiento, desde crear la cuenta hasta entregar y cobrar un
pedido:

- **Cuentas:** registro, inicio de sesión y datos separados por emprendimiento.
- **Catálogo:** productos con variantes (talle, color o sabor), cada una con su precio y su stock.
- **Stock:** se descuenta al confirmar un pedido y se devuelve si se cancela. También se puede ajustar a mano,
  indicando el motivo, y la app avisa cuando queda poco.
- **Pedidos:** pasan por Recibido → En preparación → Listo → Entregado (o Cancelado), con retiro o envío y fecha
  prevista.
- **Clientes y cobros:** los datos de cada cliente y si cada pedido está pagado o pendiente.
- **Inicio y estadísticas:** ventas, pedidos por estado, cobros pendientes, productos más vendidos y stock bajo.
- **Búsqueda y filtros** para encontrar pedidos y productos.
- **WhatsApp:** recibir un mensaje y registrar el pedido automáticamente. Lo resolvimos con IA, como cuento más abajo.

Para mantenerlo simple, dejamos afuera la facturación electrónica, la contabilidad, los pagos parciales y una app
nativa.

Además del MVP, sumamos fotos de los productos, un calendario de entregas que se puede exportar, hasta 3
emprendimientos por cuenta, un recorrido guiado y un Asistente IA.

## Funciones con IA

Las dos usan Google Gemini:

- **Asistente IA:** responde preguntas sobre los productos, los clientes y los pedidos. Gemini elige qué consultar, el
  backend busca los datos y la app los muestra sin volver a pasarlos por la IA. Así, los datos de esas consultas salen
  de la base y no los inventa el modelo.
- **Bandeja de WhatsApp:** reúne las charlas con los clientes. La IA puede dejar un pedido en Recibidos, pedir una
  aclaración, contestar una consulta o pasar la charla a una persona. Antes de crear un pedido, el backend valida los
  productos, las cantidades y el stock, y toma los precios de la base. La IA viene apagada: se prende con
  `WHATSAPP_AI_ENABLED=true` y necesita una cuenta de WhatsApp Cloud API
  ([más detalles](docs/bandeja-whatsapp-ia.md)).

## Mi parte: el frontend

- **Pantallas:** las desarrollé con Next.js, React y Tailwind CSS, siguiendo los diseños de UX/UI y adaptadas a
  celular y computadora.
- **Conexión con el backend:** conecté la app con la API y con Supabase Auth. También armé un modo de prueba con datos
  de ejemplo, para poder recorrerla sin backend ni base de datos.
- **Formularios y errores:** usé React Hook Form y Zod para las validaciones, y mensajes que explican qué pasó.
- **IA:** hice la pantalla del Asistente y la primera versión de la Bandeja de WhatsApp, que después amplió backend.
- **Experiencia de uso:** sumé el recorrido guiado, mejoras de accesibilidad y el cierre de sesión después de 15
  minutos sin actividad.

## Stack

| Parte | Tecnologías |
| --- | --- |
| Frontend (`frontend/`) | Next.js 16 (App Router), React 19, JavaScript, Tailwind CSS 4, React Hook Form + Zod |
| Backend (raíz) | Node.js, Express 5, Zod; pruebas con Jest + Supertest |
| Base de datos y cuentas | Supabase: PostgreSQL con RLS por emprendimiento, Auth y Storage (fotos) |
| Integraciones | WhatsApp Cloud API (webhook) y Google Gemini (`@google/genai`) para las funciones con IA |

## Estructura

```text
KIVO/
├── src/                API REST (Express): rutas, controladores, servicios y middlewares
├── migrations/         Cambios de la base de Supabase, en orden
├── seeds/              Datos de prueba para QA
├── scripts/            Utilidades (simular mensajes de WhatsApp)
├── docs/contratos.md   Qué usa el front de cada endpoint y qué falta
├── documentacion.md    Documentación de la API
└── frontend/           App web (Next.js)
    └── src/
        ├── app/        Pantallas y rutas
        ├── features/   Lógica y componentes de cada módulo
        ├── components/ Componentes reutilizables (átomos, moléculas y organismos)
        ├── services/   Conexión con la API y con Supabase
        └── mocks/      Datos del modo de prueba
```

## Instalación paso a paso

### Requisitos

- **Node.js 20.9 o superior** (lo pide Next.js 16; se probó con Node 22) y npm.
- Un proyecto propio de **Supabase** con las migraciones aplicadas (paso 3). Para recorrer la app sin base de datos
  alcanza con el [modo de prueba](#probar-sin-backend-modo-de-prueba).

### 1. Clonar el repositorio

```bash
git clone https://github.com/LaureanoRoel/KIVO.git
cd KIVO
```

### 2. Configurar el backend

```bash
npm install
cp .env.example .env
```

En Windows (cmd), en lugar de `cp` se usa `copy .env.example .env`. Después, completar el `.env`:

| Variable | Para qué sirve |
| --- | --- |
| `PORT` | Puerto de la API (por defecto, 4000) |
| `SUPABASE_URL` | URL del proyecto de Supabase |
| `SUPABASE_ANON_KEY` | Clave pública de Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave de servicio: **es secreta** y va solo en el backend |
| `GEMINI_API_KEY` | Asistente IA. Por ahora la API no arranca sin esta variable |
| `WHATSAPP_VERIFY_TOKEN` y `WHATSAPP_APP_SECRET` | Solo para el webhook de WhatsApp |

### 3. Preparar la base de datos

En el SQL Editor de Supabase, correr los archivos de `migrations/` **en orden** (la `0011`, sola y en una
ejecución aparte). El detalle de cada una está en [documentacion.md](documentacion.md#configuración-y-uso).
Para tener datos de prueba está `seeds/caso_modelo.sql`.

### 4. Levantar la API

```bash
npm run dev
```

La API queda en `http://localhost:4000`. Las pruebas se corren con `npm test`.

### 5. Configurar y levantar el frontend

En otra terminal:

```bash
cd frontend
npm install
cp .env.example .env.local
```

Completar `frontend/.env.local`:

| Variable | Valor |
| --- | --- |
| `NEXT_PUBLIC_USAR_MOCKS` | `false` para usar la API real (`true` es el modo de prueba, ver abajo) |
| `NEXT_PUBLIC_API_URL` | `http://localhost:4000` (la URL de la API, sin `/api` al final) |
| `NEXT_PUBLIC_SUPABASE_URL` | La misma `SUPABASE_URL` del backend |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | La misma `SUPABASE_ANON_KEY` del backend |

> **Importante:** nunca pongas la `SUPABASE_SERVICE_ROLE_KEY` en el frontend. Todo lo que empieza con
> `NEXT_PUBLIC_` llega al navegador.

```bash
npm run dev
```

Abrir `http://localhost:3000`, crear una cuenta y cargar el primer emprendimiento.

### Probar sin backend (modo de prueba)

Con `NEXT_PUBLIC_USAR_MOCKS=true`, el frontend funciona solo, con datos de ejemplo que se guardan en el
navegador. En la pantalla de ingreso aparece **"Ingresar como UsuarioDEMO"**. Sirve para recorrer la app sin
claves ni base de datos.

## Scripts

| Dónde | Comando | Qué hace |
| --- | --- | --- |
| Raíz | `npm run dev` | Levanta la API y la reinicia sola con cada cambio (nodemon) |
| Raíz | `npm start` | Levanta la API en modo normal |
| Raíz | `npm test` | Corre las pruebas de la API (Jest) |
| `frontend/` | `npm run dev` | Levanta la app web en modo desarrollo |
| `frontend/` | `npm run build` y `npm start` | Arma la app optimizada y la levanta, como en producción |
| `frontend/` | `npm run lint` | Revisa el código (ESLint) |

## Documentación

- [documentacion.md](documentacion.md): endpoints, modelos, errores y migraciones de la API.
- [docs/contratos.md](docs/contratos.md): qué endpoint usa cada pantalla y qué le falta a backend.
- [diccionario_datos.md](diccionario_datos.md) y `DER-supabase.png`: el modelo de datos.

## Equipo

Equipo 8 de InnovaLab:

| Integrante | Rol | LinkedIn |
| --- | --- | --- |
| Manuel Laureano Roel | Frontend | [LinkedIn](https://www.linkedin.com/in/manuel-laureano-roel-72b381152/) |
| Yamila Tamara Valveson | UX/UI | [LinkedIn](https://www.linkedin.com/in/yamila-valveson-3395373aa/) |
| Lorena Febbraro | Backend | [LinkedIn](https://www.linkedin.com/in/lorena-febbraro/) |
| Gianluca Vanella | Backend | [LinkedIn](https://www.linkedin.com/in/gianluca-vanella-06b276215/) |
| Isabel Espinoza | Data | [LinkedIn](https://www.linkedin.com/in/isabelespinozaba/) |
| Luciana Moreno | Data | [LinkedIn](https://www.linkedin.com/in/luciana-moreno-4a930714/) |
| Ezequiel Bollon | QA Tester | [LinkedIn](https://www.linkedin.com/in/ezequielbollon/) |
