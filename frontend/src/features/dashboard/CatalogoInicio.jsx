import Link from "next/link";
import { clasesBoton } from "@/components/atomos/Boton";
import FotoProducto from "@/components/atomos/FotoProducto";
import Icono from "@/components/atomos/Icono";
import InsigniaStock from "@/features/catalogo/InsigniaStock";
import { formatearMoneda, pluralizar } from "@/lib/formato";
import { esCritico } from "@/services/catalogo";

const CANTIDAD = 3;

// "Mi catálogo" del Inicio (nuevo diseño): 3 productos con su foto grande, precio y stock (el diseño muestra
// "% OFF", pero los descuentos todavía no existen). Primero los que necesitan reposición, para que se vean
// enseguida; después los más nuevos. Arriba, el aviso de stock crítico (#132), que antes era una franja roja
// a lo ancho del Inicio. criticas: variantesCriticas() de services/dashboard.js.
export default function CatalogoInicio({ productos, criticas = [], className = "" }) {
  const activos = productos.filter((p) => p.activo);
  const elegidos = [...activos.filter((p) => esCritico(p.estadoStock)), ...activos.filter((p) => !esCritico(p.estadoStock)).reverse()].slice(0, CANTIDAD);
  const conProblemas = new Set(criticas.map((c) => c.producto)).size;

  return (
    <section aria-labelledby="t-catalogo-inicio" className={`flex flex-col gap-4 rounded-tarjeta border border-borde bg-superficie p-5 ${className}`}>
      <div>
        <h2 id="t-catalogo-inicio" className="text-xl font-semibold">
          Mi catálogo
        </h2>
        <p className="text-sm text-texto-suave">Tus productos y su stock disponible.</p>
      </div>

      {conProblemas > 0 && (
        <p className="flex items-start gap-2 rounded-control bg-error-suave p-3 text-sm text-error-texto">
          <Icono nombre="alerta" className="mt-0.5 size-4 shrink-0" />
          <span>
            {pluralizar(conProblemas, "producto", "productos")} sin stock o en su mínimo.{" "}
            <Link
              href="/catalogo?filtro=stock_bajo"
              className="rounded-sm font-semibold whitespace-nowrap underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-primario"
            >
              Ver en Catálogo
            </Link>
          </span>
        </p>
      )}

      {elegidos.length === 0 ? (
        <p className="text-sm text-texto-suave">Todavía no hay productos activos.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-borde">
          {elegidos.map((producto) => (
            <li key={producto.id} className="py-2.5 first:pt-0 last:pb-0">
              <Link
                href={`/catalogo/${producto.id}`}
                className="flex items-center gap-4 rounded-control hover:bg-fondo focus-visible:outline-2 focus-visible:outline-primario"
              >
                <FotoProducto imagen={producto.imagen} sizes="6rem" className="h-[6.875rem] w-[5.75rem] shrink-0" />
                <span className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
                  <span className="w-full truncate text-sm font-semibold">{producto.nombre}</span>
                  <span className="font-semibold tabular-nums">
                    {producto.tieneVariantes ? `desde ${formatearMoneda(producto.precioDesde)}` : formatearMoneda(producto.precioDesde)}
                  </span>
                  <InsigniaStock
                    estado={producto.estadoStock}
                    unidades={producto.stockTotal}
                    aPedido={producto.variantes.every((v) => v.controlaStock === false)}
                    mostrarUnidades={producto.tieneVariantes}
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link href="/catalogo" className={`${clasesBoton({ variante: "secundario", anchoCompleto: true })} mt-auto`}>
        Ver catálogo completo →
      </Link>
    </section>
  );
}
