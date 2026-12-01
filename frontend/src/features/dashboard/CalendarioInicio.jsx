"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Icono from "@/components/atomos/Icono";
import { claveDia, desdeClave, NIVELES_DIA, nivelDelDia, nombreDelDia, nombreDelMes, pedidosPorDia, sumarDias } from "@/features/calendario/agenda";
import { pluralizar } from "@/lib/formato";

const INICIAL = ["D", "L", "M", "M", "J", "V", "S"]; // getDay(): 0 = domingo
// Domingo de la semana de una fecha (las semanas van de domingo a sábado, como el diseño y los almanaques de acá).
const domingoDe = (fecha) => sumarDias(new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()), -fecha.getDay());
const flecha =
  "flex size-tactil items-center justify-center rounded-full hover:bg-white/50 focus-visible:outline-2 focus-visible:outline-primario";

// "Tu calendario" del Inicio (nuevo diseño): caja menta con una semana, flechas para moverse y un puntito en los
// días con entregas o retiros. El color del puntito dice cómo está el día (atrasado, por entregar o entregado),
// con la leyenda abajo: no solo color (WCAG 1.4.1). Abajo, cuántas entregas hay el día elegido y el link a ese
// día en el Calendario. El rojo del diseño (#FF4D5E) tiene 2,3:1 sobre la menta; estos colores pasan 3:1.
export default function CalendarioInicio({ pedidos, className = "" }) {
  const ahora = new Date();
  const hoy = claveDia(ahora);
  const [domingo, setDomingo] = useState(() => domingoDe(ahora));
  const [elegido, setElegido] = useState(hoy);
  const porDia = useMemo(() => pedidosPorDia(pedidos), [pedidos]);
  const dias = Array.from({ length: 7 }, (_, indice) => sumarDias(domingo, indice));
  const sinEntregar = (porDia.get(elegido) ?? []).filter((p) => p.estado !== "entregado").length;
  const cuando = elegido === hoy ? "para hoy" : `para el ${nombreDelDia(desdeClave(elegido)).toLowerCase()}`;

  return (
    <section aria-labelledby="t-calendario" className={`flex flex-col gap-3 rounded-tarjeta bg-menta p-5 text-texto ${className}`}>
      <h2 id="t-calendario" className="text-lg font-semibold">
        Tu calendario
      </h2>
      <div className="flex items-center justify-between gap-2">
        {/* El mes de la mitad de la semana (si la semana cruza de mes, manda la mayoría de los días) */}
        <p className="text-sm font-semibold" aria-live="polite">
          {nombreDelMes(sumarDias(domingo, 3))}
        </p>
        <div className="flex">
          <button type="button" aria-label="Semana anterior" onClick={() => setDomingo(sumarDias(domingo, -7))} className={flecha}>
            <Icono nombre="flechaIzquierda" className="size-4" />
          </button>
          <button type="button" aria-label="Semana siguiente" onClick={() => setDomingo(sumarDias(domingo, 7))} className={flecha}>
            <Icono nombre="flechaDerecha" className="size-4" />
          </button>
        </div>
      </div>

      <div role="group" aria-label="Días de la semana" className="grid grid-cols-7">
        {dias.map((dia) => {
          const clave = claveDia(dia);
          const lista = porDia.get(clave) ?? [];
          const nivel = lista.length ? nivelDelDia(lista, ahora) : null;
          const esElegido = clave === elegido;
          return (
            <button
              key={clave}
              type="button"
              aria-pressed={esElegido}
              aria-current={clave === hoy ? "date" : undefined}
              aria-label={`${nombreDelDia(dia)}: ${lista.length ? `${pluralizar(lista.length, "pedido")}, ${NIVELES_DIA[nivel].etiqueta.toLowerCase()}` : "sin pedidos"}`}
              onClick={() => setElegido(clave)}
              className={`mx-auto flex h-16 w-full max-w-11 flex-col items-center justify-center gap-1 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario ${
                esElegido ? "bg-primario text-white" : `hover:bg-white/50 ${clave === hoy ? "ring-1 ring-menta-texto" : ""}`
              }`}
            >
              <span className={`text-xs font-medium ${esElegido ? "" : "text-menta-texto"}`}>{INICIAL[dia.getDay()]}</span>
              <span className="text-sm font-semibold tabular-nums">{dia.getDate()}</span>
              <span aria-hidden="true" className={`size-1.5 rounded-full ${nivel ? `${NIVELES_DIA[nivel].punto} ${esElegido ? "ring-1 ring-white" : ""}` : ""}`} />
            </button>
          );
        })}
      </div>

      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-menta-texto" aria-label="Qué dice cada puntito">
        {Object.entries(NIVELES_DIA).map(([clave, { etiqueta, punto }]) => (
          <li key={clave} className="flex items-center gap-1.5">
            <span className={`size-2 rounded-full ${punto}`} aria-hidden="true" />
            {etiqueta}
          </li>
        ))}
      </ul>

      <Link
        href={`/calendario?dia=${elegido}`}
        className="flex min-h-tactil items-center justify-between gap-2 border-t border-menta-borde pt-2 text-sm font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-primario"
      >
        {sinEntregar ? `${pluralizar(sinEntregar, "entrega programada", "entregas programadas")} ${cuando}` : `Nada pendiente ${cuando}`}
        <Icono nombre="flechaDerecha" className="size-4" />
      </Link>
    </section>
  );
}
