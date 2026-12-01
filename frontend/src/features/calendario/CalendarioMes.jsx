"use client";

import Icono from "@/components/atomos/Icono";
import { claveDia, NIVELES_DIA, nivelDelDia, nombreDelDia, nombreDelMes, semanasDelMes } from "@/features/calendario/agenda";
import { ESTADOS } from "@/features/pedidos/presentacion";
import { formatearHora, pluralizar } from "@/lib/formato";

// Las etapas que pueden aparecer en el calendario (los cancelados no tienen fecha que cumplir).
const ETAPAS = ["recibido", "en_preparacion", "listo", "entregado"];

const DIAS = [
  ["D", "domingo"],
  ["L", "lunes"],
  ["M", "martes"],
  ["M", "miércoles"],
  ["J", "jueves"],
  ["V", "viernes"],
  ["S", "sábado"],
];

const flecha =
  "flex size-10 items-center justify-center rounded-control text-texto hover:bg-white/50 focus-visible:outline-2 focus-visible:outline-primario";

// Mes con los pedidos de cada día (nuevo diseño). Va sobre la caja menta (como "Tu calendario" del Inicio): cada
// día es una cajita blanca, hoy lleva un anillo y el elegido va oscuro. Cada día con pedidos lleva un puntito del
// color de cómo está (atrasado, por entregar o entregado). detallado: la versión grande de Calendario, que además
// muestra la hora y el cliente de los primeros pedidos del día, cada uno con el color de su etapa (rosa, lila,
// celeste o gris, como el tablero de Pedidos). Las dos cosas tienen su leyenda abajo: no solo color (WCAG 1.4.1).
// porDia: Map de claveDia → pedidos (agenda.js). seleccionado: la clave del día elegido.
export default function CalendarioMes({ mes, porDia, seleccionado, onElegir, onCambiarMes, ahora = new Date(), detallado = false }) {
  const hoy = claveDia(ahora);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold" aria-live="polite">
          {nombreDelMes(mes)}
        </p>
        <div className="flex gap-1">
          <button type="button" onClick={() => onCambiarMes(-1)} aria-label="Mes anterior" className={flecha}>
            <Icono nombre="flechaIzquierda" className="size-4" />
          </button>
          <button type="button" onClick={() => onCambiarMes(1)} aria-label="Mes siguiente" className={flecha}>
            <Icono nombre="flechaDerecha" className="size-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-menta-texto" aria-hidden="true">
        {DIAS.map(([letra, nombre]) => (
          <abbr key={nombre} title={nombre} className="no-underline">
            {letra}
          </abbr>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {semanasDelMes(mes.getFullYear(), mes.getMonth())
          .flat()
          .map((dia) => {
            const clave = claveDia(dia);
            const lista = porDia.get(clave) ?? [];
            const nivel = lista.length ? nivelDelDia(lista, ahora) : null;
            const elegido = clave === seleccionado;
            const deOtroMes = dia.getMonth() !== mes.getMonth();
            const descripcion = lista.length ? `: ${pluralizar(lista.length, "pedido")}, ${NIVELES_DIA[nivel].etiqueta.toLowerCase()}` : "";
            const estado = elegido
              ? "bg-primario text-white"
              : `${clave === hoy ? "font-bold ring-2 ring-menta-texto" : ""} ${deOtroMes ? "bg-white/35 text-menta-texto" : "bg-white/80"} hover:bg-white`;
            return (
              <button
                key={clave}
                type="button"
                onClick={() => onElegir(clave)}
                aria-pressed={elegido}
                aria-label={`${nombreDelDia(dia)}${clave === hoy ? " (hoy)" : ""}${descripcion}`}
                className={`flex flex-col rounded-control focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primario ${
                  detallado ? "min-h-14 items-stretch gap-1 p-1.5 text-left lg:min-h-24" : "h-11 items-center justify-center gap-1 text-sm"
                } ${estado}`}
              >
                <span className={detallado ? "px-1 text-sm" : ""}>{dia.getDate()}</span>
                {nivel && !detallado && <span className={`size-1.5 rounded-full ${NIVELES_DIA[nivel].punto} ${elegido ? "ring-1 ring-white" : ""}`} aria-hidden="true" />}
                {/* Celular y tablet (la columna mide 360 px hasta lg): en una cajita de ~45 px los pedidos no entran; va el
                    puntito del día con la cantidad. Los pedidos se ven desde lg, donde el mes ocupa 8 columnas. */}
                {nivel && detallado && (
                  <span aria-hidden="true" className="flex items-center gap-1 px-1 text-[11px] font-semibold lg:hidden">
                    <span className={`size-1.5 shrink-0 rounded-full ${NIVELES_DIA[nivel].punto} ${elegido ? "ring-1 ring-white" : ""}`} />
                    {lista.length}
                  </span>
                )}
                {detallado &&
                  lista.slice(0, 2).map((pedido) => (
                    <span
                      key={pedido.id}
                      aria-hidden="true"
                      className={`hidden items-center gap-1 truncate rounded px-1 py-0.5 text-[11px] font-medium lg:flex ${ESTADOS[pedido.estado].clases}`}
                    >
                      <span className={`size-1.5 shrink-0 rounded-full ${NIVELES_DIA[nivelDelDia([pedido], ahora)].punto}`} />
                      <span className="truncate">
                        {formatearHora(pedido.fechaPrevista)} · {pedido.cliente?.nombre ?? `#${pedido.numero}`}
                      </span>
                    </span>
                  ))}
                {detallado && lista.length > 2 && (
                  <span aria-hidden="true" className="hidden px-1 text-[11px] font-medium lg:block">
                    + {lista.length - 2} más
                  </span>
                )}
              </button>
            );
          })}
      </div>

      <div className="flex flex-col gap-2 text-xs text-menta-texto sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6">
        <ul className="flex flex-wrap gap-x-4 gap-y-1" aria-label="Qué dice cada puntito">
          {Object.entries(NIVELES_DIA).map(([clave, { etiqueta, punto }]) => (
            <li key={clave} className="flex items-center gap-1.5">
              <span className={`size-2 rounded-full ${punto}`} aria-hidden="true" />
              {etiqueta}
            </li>
          ))}
        </ul>
        {detallado && (
          <ul className="flex flex-wrap gap-1.5" aria-label="Color de cada etapa">
            {ETAPAS.map((etapa) => (
              <li key={etapa} className={`rounded px-1.5 py-0.5 font-medium ${ESTADOS[etapa].clases}`}>
                {ESTADOS[etapa].etiqueta}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
