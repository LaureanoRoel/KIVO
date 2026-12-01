"use client";

import Link from "next/link";
import { clasesBoton } from "@/components/atomos/Boton";
import Icono from "@/components/atomos/Icono";
import Insignia from "@/components/atomos/Insignia";
import { nivelDelDia, tipoDe } from "@/features/calendario/agenda";
import { linkGoogleCalendar } from "@/features/calendario/exportar";
import { ESTADOS } from "@/features/pedidos/presentacion";
import { formatearHora, pluralizar } from "@/lib/formato";

const lugarDe = (pedido) =>
  tipoDe(pedido) === "retiro" ? "Retiro en el local" : pedido.modalidadEntrega === "envio" ? (pedido.direccion ?? "Envío: falta la dirección") : "Entrega a definir";

// Franja de la izquierda de cada tarjeta: el tono oscuro de su etapa (rosa, lila, celeste o gris, como el tablero).
const FRANJA = {
  recibido: "border-l-recibido-texto",
  en_preparacion: "border-l-preparacion-texto",
  listo: "border-l-listo-texto",
  entregado: "border-l-entregado-texto",
  cancelado: "border-l-cancelado-texto",
};

// Pedidos de un día del calendario: hora, entrega o retiro, cliente, lugar y estado. Van en la caja lila del
// Calendario (nuevo diseño), en tarjetas blancas con la franja del color de su etapa y la hora en lila, como
// "Entregas pendientes" del Inicio. Cada uno se puede abrir en Pedidos y, en la versión completa, pasar a Google
// Calendar (un link que abre el evento ya armado).
// compacto: con lo justo y un link al pedido. limite: cuántos mostrar; el resto, en el Calendario.
export default function PedidosDelDia({ pedidos, compacto = false, limite = Infinity, ahora = new Date() }) {
  if (pedidos.length === 0) {
    return <p className="rounded-control bg-white/60 px-3 py-3 text-sm text-lila-texto">No hay entregas ni retiros para este día.</p>;
  }
  // La dirección de la app, para dejar el link al pedido dentro del evento de Google Calendar.
  const origen = typeof window === "undefined" ? "" : window.location.origin;
  const resto = pedidos.length - limite;

  return (
    <ul className="flex flex-col gap-2">
      {resto > 0 && (
        <li className="order-last">
          <Link href="/calendario" className="text-sm font-medium underline underline-offset-4 hover:no-underline">
            Ver los {pedidos.length} del día en el calendario
          </Link>
        </li>
      )}
      {pedidos.slice(0, limite).map((pedido) => {
        const atrasado = nivelDelDia([pedido], ahora) === "atrasado";
        const cliente = pedido.cliente?.nombre ?? "Sin cliente";
        return (
          <li key={pedido.id} className={`flex flex-col gap-2 rounded-control border-l-4 bg-superficie p-3 ${FRANJA[pedido.estado]}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold tracking-wide text-lila-fuerte uppercase">
                  {tipoDe(pedido) === "retiro" ? "Retiro" : "Entrega"} · {formatearHora(pedido.fechaPrevista)}
                </p>
                <p className="truncate font-semibold">
                  {cliente} <span className="font-normal text-texto-suave">· #{pedido.numero}</span>
                </p>
                <p className="truncate text-sm text-texto-suave">
                  {lugarDe(pedido)} · {pluralizar(pedido.unidades, "producto")}
                </p>
              </div>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${ESTADOS[pedido.estado].clases}`}>{ESTADOS[pedido.estado].etiqueta}</span>
            </div>
            {atrasado && (
              <span>
                <Insignia tono="error" icono="alerta">
                  Atrasado
                </Insignia>
              </span>
            )}
            {compacto ? (
              <Link href={`/pedidos?pedido=${pedido.id}`} className="self-start text-sm font-medium underline underline-offset-4 hover:no-underline">
                Ver pedido
              </Link>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Link href={`/pedidos?pedido=${pedido.id}`} className={clasesBoton({ variante: "secundario" })}>
                  Ver pedido
                </Link>
                <a
                  href={linkGoogleCalendar(pedido, origen)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Agregar el pedido #${pedido.numero} a Google Calendar (se abre en otra pestaña)`}
                  className={clasesBoton({ variante: "secundario" })}
                >
                  <Icono nombre="calendario" className="size-4" />
                  Google Calendar
                </a>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
