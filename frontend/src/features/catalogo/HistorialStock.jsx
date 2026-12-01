"use client";

import { useEffect, useState } from "react";
import { obtenerMovimientos, TIPOS_MOVIMIENTO } from "@/services/catalogo";
import { tiempoRelativo } from "@/lib/formato";

const MAXIMO_VISIBLE = 10;

// Últimos movimientos de stock del producto (#93): ventas, cancelaciones y ajustes con su motivo.
// Los ajustes se hacen desde el catálogo (DialogoAjusteStock); acá solo se consultan.
export default function HistorialStock({ emprendimientoId, productoId }) {
  const [resultado, setResultado] = useState({ productoId: null, movimientos: [], error: null });

  useEffect(() => {
    let vigente = true;
    obtenerMovimientos(emprendimientoId, productoId)
      .then((movimientos) => vigente && setResultado({ productoId, movimientos, error: null }))
      .catch((error) => vigente && setResultado({ productoId, movimientos: [], error }));
    return () => {
      vigente = false;
    };
  }, [emprendimientoId, productoId]);

  const cargando = resultado.productoId !== productoId;
  const visibles = resultado.movimientos.slice(0, MAXIMO_VISIBLE);

  return (
    <section className="flex flex-col gap-4 rounded-tarjeta border border-borde bg-superficie p-6 lg:col-span-8">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">Movimientos de stock</h2>
        <p className="text-sm text-texto-suave">
          Cada cambio queda registrado con su motivo. Para sumar o restar unidades, tocá el stock del producto en el catálogo.
        </p>
      </div>

      {cargando && <p className="text-sm text-texto-suave">Cargando movimientos…</p>}
      {!cargando && resultado.error && (
        // "No disponible todavía" (falta endpoint en backend) se muestra como aviso, no como falla.
        <p className={`text-sm ${resultado.error.name === "NoDisponible" ? "text-texto-suave" : "text-error"}`}>
          {resultado.error.name === "NoDisponible" ? resultado.error.message : "No pudimos cargar los movimientos. Probá de nuevo más tarde."}
        </p>
      )}
      {!cargando && !resultado.error && visibles.length === 0 && (
        <p className="text-sm text-texto-suave">Todavía no hay movimientos registrados desde la app.</p>
      )}

      {visibles.length > 0 && (
        <ul className="divide-y divide-borde">
          {visibles.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-4 py-3 text-sm">
              <span className="flex flex-col">
                <span className="font-medium">
                  {TIPOS_MOVIMIENTO[m.tipoMovimiento]}
                  {m.nombreVariante !== "Universal" && <span className="font-normal text-texto-suave"> · {m.nombreVariante}</span>}
                </span>
                <span className="text-xs text-texto-suave">{tiempoRelativo(m.createdAt)}</span>
              </span>
              <span className={`font-semibold ${m.cantidad > 0 ? "text-exito" : "text-error"}`}>
                {m.cantidad > 0 ? `+${m.cantidad}` : m.cantidad} u.
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
