import Link from "next/link";
import Icono from "@/components/atomos/Icono";
import Insignia from "@/components/atomos/Insignia";
import Interruptor from "@/components/atomos/Interruptor";
import MiniaturaProducto from "@/components/atomos/MiniaturaProducto";
import ControlStockRapido from "@/features/catalogo/ControlStockRapido";
import InsigniaStock from "@/features/catalogo/InsigniaStock";
import { estadoDeStock } from "@/services/catalogo";
import { formatearMoneda, pluralizar } from "@/lib/formato";

// Cuántas tarjetas se ven: 4 en la lista del Inicio y 3 en la fila de Reportes (como en los diseños).
const LIMITE = { lista: 4, fila: 3 };

// Una variante con su contador (UI Kit, el mismo del catálogo) y el interruptor de disponibilidad del producto.
// Si el producto está inactivo se ve atenuado, como en el diseño.
function ItemStock({ producto, variante, emprendimientoId, onStockGuardado, onCambiarActivo, onError }) {
  const nombre = producto.tieneVariantes ? `${producto.nombre} · ${variante.nombreVariante}` : producto.nombre;
  const atenuado = producto.activo ? "" : "opacity-60";

  return (
    <li className="flex flex-col gap-3 rounded-tarjeta border border-borde p-4">
      <Link
        href={`/catalogo/${producto.id}`}
        className={`flex min-w-0 items-center gap-3 rounded-control focus-visible:outline-2 focus-visible:outline-primario ${atenuado}`}
      >
        {/* Miniatura de 48 × 48 del UI Kit, con la foto si tiene */}
        <MiniaturaProducto imagen={producto.imagen} />
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-semibold">{nombre}</span>
          <span className="text-sm text-texto-suave">{formatearMoneda(variante.precio)}</span>
        </span>
      </Link>
      <span className={atenuado}>
        <InsigniaStock estado={estadoDeStock(variante.stockDisponible, variante.stockMinimo, variante.controlaStock)} unidades={variante.stockDisponible} />
      </span>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ControlStockRapido
          key={`${variante.id}:${variante.stockDisponible}`}
          emprendimientoId={emprendimientoId}
          nombre={nombre}
          variante={variante}
          onGuardado={(mensaje) => onStockGuardado(producto.id, mensaje)}
          onError={onError}
        />
        <span className="flex items-center gap-1">
          <span className="text-sm text-texto-suave">{producto.activo ? "Disponible" : "Inactivo"}</span>
          <Interruptor
            activo={producto.activo}
            onCambiar={(activo) => onCambiarActivo(producto, activo)}
            etiqueta={`${producto.nombre}: ${producto.activo ? "disponible" : "inactivo"}`}
          />
        </span>
      </div>
    </li>
  );
}

// Stock a mano sin salir de la pantalla: "Control rápido de inventario" en el Inicio (#132) y "Necesitan
// reposición" en Reportes (#133). items: [{ producto, variante }] (useDatosNegocio().itemsStock): las variantes
// que estaban críticas al entrar. Siguen en la lista aunque se repongan, hasta que se vuelva a entrar.
// disposicion: "lista" (columna angosta del Inicio, con "Ver catálogo" arriba) o "fila" (Reportes: a todo el
// ancho, con la pastilla "N críticas" junto al título, "Ver alertas en Catálogo →" a la derecha y 3 tarjetas).
export default function ControlInventario({
  titulo,
  descripcion,
  items,
  criticas,
  disposicion = "lista",
  emprendimientoId,
  onStockGuardado,
  onCambiarActivo,
  onError,
  className = "",
}) {
  const enFila = disposicion === "fila";
  const limite = LIMITE[disposicion];

  return (
    <section aria-labelledby="t-inventario" className={`flex flex-col gap-4 rounded-tarjeta border border-borde bg-superficie p-4 lg:p-6 ${className}`}>
      {enFila ? (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="t-inventario" className="text-lg font-semibold">
                {titulo}
              </h2>
              {criticas > 0 && <Insignia tono="error">{pluralizar(criticas, "crítica")}</Insignia>}
            </div>
            <p className="text-sm text-texto-suave">{descripcion}</p>
          </div>
          <Link
            href="/catalogo?filtro=stock_bajo"
            className="flex min-h-tactil items-center gap-1 rounded-control text-sm font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-primario max-lg:hidden"
          >
            Ver alertas en Catálogo <Icono nombre="flechaDerecha" className="size-4" />
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          <h2 id="t-inventario" className="text-lg font-semibold">
            {titulo}
          </h2>
          {criticas > 0 && (
            <p className="text-sm font-medium text-error lg:hidden">{pluralizar(criticas, "producto crítico", "productos críticos")}</p>
          )}
          <p className="text-sm text-texto-suave">{descripcion}</p>
          <Link href="/catalogo" className="mt-1 flex items-center gap-1 self-start text-sm font-medium hover:underline max-lg:hidden">
            Ver catálogo <Icono nombre="flechaDerecha" className="size-4" />
          </Link>
        </div>
      )}

      {items.length === 0 ? (
        <p className="flex items-center gap-2 rounded-control bg-exito-suave p-3 text-sm text-exito-texto">
          <Icono nombre="check" className="size-4" />
          Todo tu stock está al día.
        </p>
      ) : (
        // Lista: entre lg y xl el bloque va a todo el ancho y las tarjetas se acomodan de a dos.
        <ul className={enFila ? "grid gap-4 sm:grid-cols-2 xl:grid-cols-3" : "grid gap-3 lg:grid-cols-2 xl:grid-cols-1"}>
          {items.slice(0, limite).map(({ producto, variante }) => (
            <ItemStock
              key={variante.id}
              producto={producto}
              variante={variante}
              emprendimientoId={emprendimientoId}
              onStockGuardado={onStockGuardado}
              onCambiarActivo={onCambiarActivo}
              onError={onError}
            />
          ))}
        </ul>
      )}

      {items.length > limite && (
        <p className="text-sm text-texto-suave">Y {pluralizar(items.length - limite, "producto más", "productos más")} para revisar en el catálogo.</p>
      )}

      {/* Mobile: botón píldora al pie (diseño #132). En desktop el link está arriba. */}
      <Link
        href="/catalogo?filtro=stock_bajo"
        className="flex h-12 items-center justify-center gap-2 rounded-full border border-borde bg-superficie px-4 text-sm font-semibold hover:bg-fondo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario lg:hidden"
      >
        Ver alertas en Catálogo <Icono nombre="flechaDerecha" className="size-4" />
      </Link>
    </section>
  );
}
