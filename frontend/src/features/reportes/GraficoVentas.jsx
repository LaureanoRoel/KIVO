"use client";

import { useState } from "react";
import Insignia from "@/components/atomos/Insignia";
import { formatearMoneda } from "@/lib/formato";

// Escala limpia para el eje: 4 o 5 marcas redondas (0, 50.000, 100.000…) que cubren el máximo.
function escala(maximo) {
  if (maximo <= 0) return { tope: 1, marcas: [0] };
  const bruto = maximo / 4;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * potencia).find((p) => p >= bruto);
  const tope = Math.ceil(maximo / paso) * paso;
  return { tope, marcas: Array.from({ length: Math.round(tope / paso) + 1 }, (_, i) => i * paso) };
}

const primeraMayuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);
const diaCorto = new Intl.DateTimeFormat("es-AR", { weekday: "short" });
const diaLargo = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric" });
const diaDelMes = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long" });

// Etiqueta del eje ("Vie", "Sem 2") y nombre completo para la tabla ("Viernes 13", "Semana del 3 al 9 de noviembre").
function nombres(tramo, indice, porSemana) {
  const desde = new Date(tramo.desde);
  if (!porSemana) return { eje: primeraMayuscula(diaCorto.format(desde).replace(".", "")), completo: primeraMayuscula(diaLargo.format(desde)) };
  return { eje: `Sem ${indice + 1}`, completo: `Semana del ${desde.getDate()} al ${diaDelMes.format(new Date(tramo.hasta - 1))}` };
}

// Las dos series, con el color de su estado: verde lo cobrado y ámbar lo pendiente (las mismas pastillas de la
// leyenda, que además lo dicen con texto e ícono y llevan una muestra del color de la columna).
const SERIES = [
  { clave: "pagado", etiqueta: "Pagado", icono: "check", tono: "exito", color: "bg-grafico-pagado" },
  { clave: "pendiente", etiqueta: "Pago pendiente", icono: "reloj", tono: "alerta", color: "bg-grafico-pendiente" },
];

// "Evolución de ventas y cobros" (mapping desktop #133): por día de esta semana (o por semana si el período es el
// mes), con lo cobrado y lo pendiente en dos columnas lado a lado. La columna marcada (al pasar el mouse, tocarla
// o con las flechas del teclado; si no, la última: hoy) se lee abajo: "Vie · $ 136.500 pagado · $ 48.000
// pendiente". "Ver tabla" muestra los mismos números sin depender del color.
// Es HTML + CSS (sin librería): las alturas van en style porque Tailwind solo genera las clases que lee escritas.
export default function GraficoVentas({ evolucion, className = "" }) {
  const [activo, setActivo] = useState(null);
  const [verTabla, setVerTabla] = useState(false);
  const { porSemana } = evolucion;

  const tramos = evolucion.tramos.map((tramo, i) => ({ ...tramo, total: tramo.pagado + tramo.pendiente, ...nombres(tramo, i, porSemana) }));
  const hayVentas = tramos.some((tramo) => tramo.total > 0);
  const { tope, marcas } = escala(Math.max(0, ...tramos.map((tramo) => Math.max(tramo.pagado, tramo.pendiente))));
  const indice = activo ?? tramos.length - 1;
  const elegido = tramos[indice];

  function alTeclado(evento) {
    const pasos = { ArrowRight: 1, ArrowLeft: -1, Home: -Infinity, End: Infinity };
    if (!(evento.key in pasos)) return;
    evento.preventDefault();
    setActivo(Math.min(tramos.length - 1, Math.max(0, indice + pasos[evento.key])));
  }

  return (
    <section aria-labelledby="t-evolucion" className={`flex min-w-0 flex-col gap-4 rounded-tarjeta border border-borde bg-superficie p-5 lg:p-6 ${className}`}>
      <h2 id="t-evolucion" className="text-lg font-semibold">
        Evolución de ventas y cobros
      </h2>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <ul aria-label="Referencias del gráfico" className="flex flex-wrap gap-2">
          {SERIES.map((serie) => (
            <li key={serie.clave}>
              <Insignia tono={serie.tono} icono={serie.icono}>
                {serie.etiqueta}
                <span className={`ml-1 inline-block size-2.5 rounded-sm ${serie.color}`} aria-hidden="true" />
              </Insignia>
            </li>
          ))}
        </ul>
        <span className="text-sm text-texto-suave">{porSemana ? "Este mes" : "Esta semana"}</span>
      </div>

      {!hayVentas ? (
        <p className="rounded-control bg-fondo p-4 text-sm text-texto-suave">Todavía no hay ventas {porSemana ? "este mes" : "esta semana"}.</p>
      ) : verTabla ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="border-b border-borde text-left text-xs text-texto-suave">
                <th scope="col" className="py-2 pr-3 font-medium">
                  {porSemana ? "Semana" : "Día"}
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">
                  Pagado
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">
                  Pendiente
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {tramos.map((tramo) => (
                <tr key={tramo.desde} className="border-b border-borde">
                  <th scope="row" className="py-2 pr-3 text-left font-normal">
                    {tramo.completo}
                  </th>
                  <td className="py-2 pr-3 text-right">{formatearMoneda(tramo.pagado)}</td>
                  <td className="py-2 pr-3 text-right">{formatearMoneda(tramo.pendiente)}</td>
                  <td className="py-2 text-right font-semibold">{formatearMoneda(tramo.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        // Se recorre con las flechas; el detalle se anuncia en el renglón de abajo (aria-live).
        <div
          role="group"
          tabIndex={0}
          aria-label="Columnas de ventas por día: usá las flechas izquierda y derecha para recorrerlas. El detalle se lee abajo."
          onKeyDown={alTeclado}
          onPointerLeave={() => setActivo(null)}
          className="flex flex-1 flex-col rounded-control focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primario"
        >
          {/* flex-1 + min-h-44: el gráfico crece hasta el alto del ranking de al lado y no queda un hueco abajo */}
          <div className="flex min-h-44 flex-1">
            {/* Eje Y: marcas redondas con el monto completo, como en el diseño */}
            <div className="relative w-20 shrink-0" aria-hidden="true">
              {marcas.map((marca) => (
                <span
                  key={marca}
                  className="absolute right-3 translate-y-1/2 text-xs whitespace-nowrap text-texto-suave tabular-nums"
                  style={{ bottom: `${(marca / tope) * 100}%` }}
                >
                  {formatearMoneda(marca)}
                </span>
              ))}
            </div>
            <div className="relative min-w-0 flex-1">
              {/* Grilla punteada y fina; la base, lisa y un poco más marcada */}
              {marcas.map((marca) => (
                <span
                  key={marca}
                  aria-hidden="true"
                  className={`absolute inset-x-0 border-t ${marca === 0 ? "border-texto-suave/40" : "border-dashed border-borde"}`}
                  style={{ bottom: `${(marca / tope) * 100}%` }}
                />
              ))}
              <div className="absolute inset-0 flex" aria-hidden="true">
                {tramos.map((tramo, i) => (
                  <div
                    key={tramo.desde}
                    onPointerEnter={() => setActivo(i)}
                    onClick={() => setActivo(i)}
                    className={`flex h-full flex-1 items-end justify-center gap-1.5 rounded-t-control ${i === indice ? "bg-fondo" : ""}`}
                  >
                    {SERIES.map((serie) => (
                      <span
                        key={serie.clave}
                        className={`w-1/4 max-w-6 rounded-t ${serie.color}`}
                        style={{ height: `${(tramo[serie.clave] / tope) * 100}%` }}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
          {/* Eje X: la columna marcada, en negrita */}
          <div className="flex pl-20" aria-hidden="true">
            {tramos.map((tramo, i) => (
              <span
                key={tramo.desde}
                className={`flex flex-1 justify-center pt-2 text-xs whitespace-nowrap ${i === indice ? "font-semibold text-texto" : "text-texto-suave"}`}
              >
                {tramo.eje}
              </span>
            ))}
          </div>
        </div>
      )}

      {hayVentas && (
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          {verTabla ? (
            <span />
          ) : (
            <p aria-live="polite" className="text-sm text-texto-suave">
              <span className="font-semibold text-texto">{elegido.eje}</span> · {formatearMoneda(elegido.pagado)} pagado ·{" "}
              {formatearMoneda(elegido.pendiente)} pendiente
            </p>
          )}
          <button
            type="button"
            onClick={() => setVerTabla((valor) => !valor)}
            aria-pressed={verTabla}
            className="min-h-tactil rounded-control px-2 text-sm font-medium underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-primario"
          >
            {verTabla ? "Ver gráfico" : "Ver tabla"}
          </button>
        </div>
      )}
    </section>
  );
}
