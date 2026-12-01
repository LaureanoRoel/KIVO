import Link from "next/link";
import InsigniaStock from "@/features/catalogo/InsigniaStock";
import { formatearMoneda } from "@/lib/formato";

const SUBTITULO = { hoy: "Más vendidos hoy", semana: "Más vendidos esta semana", mes: "Más vendidos este mes" };

// Ranking de productos más vendidos (mapping desktop #133): puesto, nombre, estado en el catálogo, precio,
// unidades e ingresos, y una barra fina con las unidades comparadas con el primero (una sola serie: carbón).
// filas: calcularReporte().ranking. Si el producto ya no está en el catálogo, se muestra sin link ni estado.
export default function RankingProductos({ filas, periodo, className = "" }) {
  const maximo = Math.max(1, ...filas.map((fila) => fila.unidades));
  return (
    <section aria-labelledby="t-ranking" className={`flex min-w-0 flex-col gap-4 rounded-tarjeta border border-borde bg-superficie p-5 lg:p-6 ${className}`}>
      <div>
        <h2 id="t-ranking" className="text-lg font-semibold">
          Ranking de productos más vendidos
        </h2>
        <p className="text-sm text-texto-suave">{SUBTITULO[periodo]}: unidades vendidas, ingresos y estado en catálogo.</p>
      </div>
      {filas.length === 0 ? (
        <p className="rounded-control bg-fondo p-4 text-sm text-texto-suave">Todavía no hay ventas en este período.</p>
      ) : (
        <ol className="flex flex-col gap-1">
          {filas.map((fila, i) => {
            const { producto } = fila;
            const aPedido = producto?.variantes.every((v) => v.controlaStock === false);
            const contenido = (
              <>
                <span className="w-5 shrink-0 pt-0.5 text-sm text-texto-suave tabular-nums">{i + 1}.</span>
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="flex items-start justify-between gap-2">
                    <span className="font-semibold">{fila.nombre}</span>
                    {producto && <InsigniaStock estado={producto.estadoStock} unidades={producto.stockTotal} aPedido={aPedido} />}
                  </span>
                  <span className="text-sm text-texto-suave">
                    {producto && `${formatearMoneda(producto.precioDesde)} · `}
                    {fila.unidades} u. vendidas ({formatearMoneda(fila.ingresos)})
                  </span>
                  {/* El ancho va en style: Tailwind no puede generar una clase por cada valor posible */}
                  <span className="h-1 w-full rounded-full bg-fondo" aria-hidden="true">
                    <span className="block h-full rounded-full bg-grafico-fuerte" style={{ width: `${(fila.unidades / maximo) * 100}%` }} />
                  </span>
                </span>
              </>
            );
            return (
              <li key={fila.productoId ?? fila.nombre}>
                {producto ? (
                  <Link
                    href={`/catalogo/${producto.id}`}
                    className="flex gap-3 rounded-control px-1 py-2.5 hover:bg-fondo focus-visible:outline-2 focus-visible:outline-primario"
                  >
                    {contenido}
                  </Link>
                ) : (
                  <div className="flex gap-3 px-1 py-2.5">{contenido}</div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
