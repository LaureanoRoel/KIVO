import Link from "next/link";
import Insignia from "@/components/atomos/Insignia";
import { claveDia, sumarDias, tipoDe } from "@/features/calendario/agenda";
import { formatearHora, pluralizar } from "@/lib/formato";
import { ESTADOS_ACTIVOS } from "@/services/pedidos";

const CANTIDAD = 3;

// "HOY · 24 nov", "MAÑANA · 25 nov", "AYER · 23 nov" o "jue · 26 nov" (en mayúsculas por CSS, como el diseño).
function cuandoEs(fecha, ahora) {
  const dia = fecha.toLocaleDateString("es-AR", { day: "numeric", month: "short" }).replace(".", "");
  const clave = claveDia(fecha);
  if (clave === claveDia(ahora)) return `Hoy · ${dia}`;
  if (clave === claveDia(sumarDias(ahora, 1))) return `Mañana · ${dia}`;
  if (clave === claveDia(sumarDias(ahora, -1))) return `Ayer · ${dia}`;
  return `${fecha.toLocaleDateString("es-AR", { weekday: "short" }).replace(".", "")} · ${dia}`;
}

// "Entregas pendientes" del Inicio (nuevo diseño): caja lila con las 3 entregas o retiros más próximos, en
// tarjetas. Los atrasados quedan primero (son los más viejos) y lo dicen; la bajada avisa cuántos hay, así no se
// pierden aunque no entren todos. Cada tarjeta abre el pedido; "Ver agenda" lleva al Calendario.
export default function EntregasPendientes({ pedidos, className = "" }) {
  const ahora = new Date();
  const pendientes = pedidos
    .filter((p) => p.fechaPrevista && ESTADOS_ACTIVOS.includes(p.estado))
    .sort((a, b) => new Date(a.fechaPrevista) - new Date(b.fechaPrevista));
  const atrasadas = pendientes.filter((p) => new Date(p.fechaPrevista) < ahora).length;
  const bajada = !pendientes.length
    ? "No hay entregas ni retiros pendientes."
    : atrasadas
      ? `Hay ${pluralizar(atrasadas, "entrega atrasada", "entregas atrasadas")}: empezá por ${atrasadas === 1 ? "esa" : "esas"}.`
      : "Todo a tiempo, todo bajo control.";

  return (
    <section aria-labelledby="t-entregas" className={`flex flex-col gap-4 rounded-tarjeta bg-lila p-5 text-texto lg:p-6 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="t-entregas" className="text-xl font-semibold">
            Entregas pendientes
          </h2>
          <p className="text-sm text-lila-texto">{bajada}</p>
        </div>
        <Link href="/calendario" className="flex min-h-tactil shrink-0 items-center text-sm font-semibold hover:underline">
          Ver agenda →
        </Link>
      </div>

      {pendientes.length > 0 && (
        <ul className="grid gap-3 lg:grid-cols-3">
          {pendientes.slice(0, CANTIDAD).map((pedido) => {
            const fecha = new Date(pedido.fechaPrevista);
            return (
              <li key={pedido.id}>
                <Link
                  href={`/pedidos?pedido=${pedido.id}`}
                  className="flex h-full flex-col gap-1 rounded-control bg-superficie p-4 hover:ring-2 hover:ring-lila-fuerte/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario"
                >
                  <span className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-lila-fuerte uppercase">{cuandoEs(fecha, ahora)}</span>
                    {fecha < ahora && (
                      <Insignia tono="error" icono="alerta">
                        Atrasado
                      </Insignia>
                    )}
                  </span>
                  <span className="mt-1 truncate text-base font-semibold">{pedido.cliente?.nombre ?? `Pedido #${pedido.numero}`}</span>
                  <span className="truncate text-xs text-texto-suave">
                    {tipoDe(pedido) === "retiro" ? "Retiro en el local" : (pedido.direccion ?? "Envío: falta la dirección")}
                  </span>
                  <span className="mt-2 text-sm font-semibold tabular-nums">{formatearHora(pedido.fechaPrevista)}</span>
                  <span className="text-xs text-texto-suave">{pluralizar(pedido.unidades, "producto")}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {pendientes.length > CANTIDAD && <p className="text-sm text-lila-texto">Y {pendientes.length - CANTIDAD} más en la agenda.</p>}
    </section>
  );
}
