import Link from "next/link";
import { formatearMoneda, pluralizar } from "@/lib/formato";

const INICIAL = ["D", "L", "M", "M", "J", "V", "S"]; // getDay(): 0 = domingo
const nombreDia = (ms) => new Date(ms).toLocaleDateString("es-AR", { weekday: "long", day: "numeric" });

// "18 — 24 noviembre", o "28 nov — 4 dic" si la semana cruza de mes (en mayúsculas por CSS, como el diseño).
function rango(desde, hasta) {
  const [inicio, fin] = [new Date(desde), new Date(hasta)];
  const mes = (fecha, largo) => fecha.toLocaleDateString("es-AR", { month: largo }).replace(".", "");
  if (inicio.getMonth() === fin.getMonth()) return `${inicio.getDate()} — ${fin.getDate()} ${mes(fin, "long")}`;
  return `${inicio.getDate()} ${mes(inicio, "short")} — ${fin.getDate()} ${mes(fin, "short")}`;
}

// "Ventas semanales" del Inicio (nuevo diseño): caja rosa con lo vendido en los últimos 7 días (pedidos
// confirmados, #130), cuánto cambió contra los 7 anteriores y una barra por día; la de hoy, oscura.
// Una sola serie, sin leyenda: el monto de cada día está en el tooltip de la barra y en una lista para lectores
// de pantalla. Abajo del total, lo que falta cobrar (cuidado con la plata): lleva a Pedidos con "Cobro: pendiente".
export default function VentasSemana({ semana, porCobrar, className = "" }) {
  const { total, cantidad, variacion, dias, desde, hasta } = semana;
  const maximo = Math.max(...dias.map((dia) => dia.total), 1);

  return (
    <section aria-labelledby="t-ventas-semana" data-recorrido="inicio-ventas" className={`flex flex-col gap-4 rounded-tarjeta bg-rosa-claro p-5 text-texto lg:flex-row lg:justify-between lg:gap-6 ${className}`}>
      <div className="flex flex-col gap-1">
        <h2 id="t-ventas-semana" className="font-semibold">
          Ventas semanales
        </h2>
        <p className="mt-2 text-3xl font-semibold tabular-nums">{formatearMoneda(total)}</p>
        {variacion !== null && (
          <p className="text-xs font-semibold text-rosa-texto">
            {variacion >= 0 ? "↑" : "↓"} {Math.abs(variacion)}% vs. semana anterior
          </p>
        )}
        {porCobrar.cantidad > 0 && (
          <Link
            href="/pedidos?cobro=pendiente"
            className="inline-flex min-h-tactil items-center self-start rounded-sm text-sm font-semibold underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-primario"
          >
            {/* Un solo <span>: adentro de un flex, el espacio antes de la flecha se perdía */}
            <span>
              Por cobrar: {formatearMoneda(porCobrar.total)}
              <span className="sr-only"> en {pluralizar(porCobrar.cantidad, "pedido")}</span> →
            </span>
          </Link>
        )}
        <p className="mt-auto pt-1 text-xs font-semibold uppercase">{rango(desde, hasta)}</p>
      </div>

      <div className="flex flex-col gap-2 lg:w-60 lg:shrink-0">
        <p className="text-xs font-semibold lg:text-right">{pluralizar(cantidad, "pedido confirmado", "pedidos confirmados")}</p>
        <div className="mt-auto flex h-24 items-end" aria-hidden="true">
          {dias.map((dia, indice) => (
            <div key={dia.desde} className="flex h-full flex-1 items-end justify-center">
              <div
                title={`${nombreDia(dia.desde)}: ${formatearMoneda(dia.total)}`}
                className={`w-4 rounded-[5px] ${indice === dias.length - 1 ? "bg-primario" : "bg-rosa-barra"}`}
                style={{ height: `${Math.max(6, (dia.total / maximo) * 100)}%` }}
              />
            </div>
          ))}
        </div>
        <div className="flex text-center text-xs font-medium text-rosa-texto" aria-hidden="true">
          {dias.map((dia) => (
            <span key={dia.desde} className="flex-1">
              {INICIAL[new Date(dia.desde).getDay()]}
            </span>
          ))}
        </div>
        <ul className="sr-only">
          {dias.map((dia) => (
            <li key={dia.desde}>
              {nombreDia(dia.desde)}: {formatearMoneda(dia.total)}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
