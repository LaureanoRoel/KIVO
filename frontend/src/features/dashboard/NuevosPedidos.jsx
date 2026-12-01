import Link from "next/link";
import Icono from "@/components/atomos/Icono";
import { ESTADOS, ORIGENES } from "@/features/pedidos/presentacion";
import { formatearDia, formatearHora, formatearMoneda, iniciales } from "@/lib/formato";

const CANTIDAD = 3;
const esDeHoy = (fechaIso, ahora) => new Date(fechaIso).toDateString() === ahora.toDateString();

function ChipEstado({ estado }) {
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${ESTADOS[estado].clases}`}>{ESTADOS[estado].etiqueta}</span>;
}

// En el diseño va la foto del cliente; no guardamos fotos de clientes, así que van sus iniciales.
function Avatar({ nombre }) {
  return (
    <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-[9px] bg-primario-suave text-xs font-semibold">
      {iniciales(nombre)}
    </span>
  );
}

function Canal({ origen }) {
  const { etiqueta, icono } = ORIGENES[origen];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <Icono nombre={icono} className="size-4 text-texto-suave" />
      {etiqueta}
    </span>
  );
}

// "Nuevos pedidos" del Inicio (nuevo diseño): los 3 últimos que entraron, con cliente, canal, importe, estado y
// hora. Cada uno abre su detalle en Pedidos. En desktop es una tabla; en el celular, una lista.
export default function NuevosPedidos({ pedidos, className = "" }) {
  const ahora = new Date();
  const ultimos = [...pedidos].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, CANTIDAD);
  const cuando = (pedido) => (esDeHoy(pedido.createdAt, ahora) ? formatearHora(pedido.createdAt) : formatearDia(pedido.createdAt, ahora));
  const enlace = (pedido) => `/pedidos?pedido=${pedido.id}`;
  const nombre = (pedido) => pedido.cliente?.nombre ?? "Sin cliente";

  return (
    <section aria-labelledby="t-nuevos" className={`flex flex-col gap-4 rounded-tarjeta border border-borde bg-superficie p-5 lg:p-6 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="t-nuevos" className="text-xl font-semibold">
            Nuevos pedidos
          </h2>
          <p className="text-sm text-texto-suave">WhatsApp e Instagram, en un mismo lugar.</p>
        </div>
        <Link href="/pedidos" className="flex min-h-tactil shrink-0 items-center text-sm font-semibold hover:underline">
          Ver todos →
        </Link>
      </div>

      {ultimos.length === 0 ? (
        <p className="text-sm text-texto-suave">Todavía no entraron pedidos. Cuando entre uno, lo vas a ver acá.</p>
      ) : (
        <>
          <table className="w-full text-sm max-lg:hidden">
            <thead>
              <tr className="text-left text-xs tracking-wide text-texto-suave uppercase">
                <th scope="col" className="pb-2 font-semibold">
                  Cliente
                </th>
                <th scope="col" className="pb-2 font-semibold">
                  Canal
                </th>
                <th scope="col" className="pb-2 font-semibold">
                  Importe
                </th>
                <th scope="col" className="pb-2 font-semibold">
                  Estado
                </th>
                <th scope="col" className="pb-2 text-right font-semibold">
                  Hora
                </th>
              </tr>
            </thead>
            <tbody>
              {ultimos.map((pedido) => (
                <tr key={pedido.id} className="border-t border-borde">
                  <td className="py-3">
                    <span className="flex items-center gap-3">
                      <Avatar nombre={nombre(pedido)} />
                      <span className="flex min-w-0 flex-col">
                        <Link href={enlace(pedido)} className="font-semibold hover:underline">
                          {nombre(pedido)}
                        </Link>
                        <span className="text-xs text-texto-suave">#{pedido.numero}</span>
                      </span>
                    </span>
                  </td>
                  <td className="py-3">
                    <Canal origen={pedido.origen} />
                  </td>
                  <td className="py-3 font-semibold tabular-nums">{formatearMoneda(pedido.total)}</td>
                  <td className="py-3">
                    <ChipEstado estado={pedido.estado} />
                  </td>
                  <td className="py-3 text-right text-texto-suave tabular-nums">{cuando(pedido)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="flex flex-col divide-y divide-borde lg:hidden">
            {ultimos.map((pedido) => (
              <li key={pedido.id}>
                <Link href={enlace(pedido)} className="flex items-center gap-3 py-3">
                  <Avatar nombre={nombre(pedido)} />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="truncate font-semibold">
                      {nombre(pedido)} <span className="font-normal text-texto-suave">· #{pedido.numero}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <ChipEstado estado={pedido.estado} />
                      <span className="text-xs text-texto-suave">{cuando(pedido)}</span>
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">{formatearMoneda(pedido.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
