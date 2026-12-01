"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Icono from "@/components/atomos/Icono";
import { useSesion } from "@/features/auth/SesionContext";
import ItemNotificacion from "@/features/notificaciones/ItemNotificacion";
import { marcarComoVistas, obtenerNotificaciones } from "@/services/notificaciones";

// Widget de notificaciones (feedback de UX/UI, docs/ux-ui/grilla.md): campana en el top bar con la
// cantidad de avisos nuevos. Es SOLO un panel desplegable (popover): no hay página de notificaciones.
// Cada aviso lleva directo a resolverlo (pedidos o el producto del catálogo).
// sinRecuadro: la de desktop (nuevo diseño), solo el ícono; en mobile va en un recuadro, como el botón de Clientes.
export default function CampanaNotificaciones({ sinRecuadro = false }) {
  const { emprendimientoActivo } = useSesion();
  const emprendimientoId = emprendimientoActivo.id;
  const [resultado, setResultado] = useState({ emprendimientoId: null, lista: [] });
  const [abierto, setAbierto] = useState(false);
  const contenedor = useRef(null);
  const idPanel = useId();

  useEffect(() => {
    let vigente = true;
    obtenerNotificaciones(emprendimientoId)
      .then((lista) => vigente && setResultado({ emprendimientoId, lista }))
      .catch(() => vigente && setResultado({ emprendimientoId, lista: [] })); // sin red: sin avisos, sin romper
    return () => {
      vigente = false;
    };
  }, [emprendimientoId]);

  // Mientras llegan las de otro emprendimiento (recién cambiado), no se muestra nada viejo.
  const lista = resultado.emprendimientoId === emprendimientoId ? resultado.lista : [];
  const nuevas = lista.filter((n) => !n.vista).length;

  // Al abrir se guardan como vistas; al cerrar se apaga el contador. Mientras el panel está
  // abierto, las nuevas siguen marcadas con el punto rojo.
  function abrir() {
    marcarComoVistas(emprendimientoId, lista.map((n) => n.id));
    setAbierto(true);
  }

  // useCallback: la misma función en cada render, así el efecto de abajo no se re-suscribe.
  const cerrar = useCallback(() => {
    setAbierto(false);
    setResultado((anterior) => ({ ...anterior, lista: anterior.lista.map((n) => ({ ...n, vista: true })) }));
  }, []);

  // Cerrar al tocar afuera o con Escape.
  useEffect(() => {
    if (!abierto) return;
    const alTocarAfuera = (evento) => !contenedor.current?.contains(evento.target) && cerrar();
    const alApretarTecla = (evento) => evento.key === "Escape" && cerrar();
    document.addEventListener("mousedown", alTocarAfuera);
    document.addEventListener("keydown", alApretarTecla);
    return () => {
      document.removeEventListener("mousedown", alTocarAfuera);
      document.removeEventListener("keydown", alApretarTecla);
    };
  }, [abierto, cerrar]);

  return (
    <div ref={contenedor} className="relative">
      <button
        type="button"
        onClick={abierto ? cerrar : abrir}
        aria-expanded={abierto}
        aria-controls={idPanel}
        aria-label={nuevas > 0 ? `Notificaciones: ${nuevas} nuevas` : "Notificaciones"}
        data-recorrido="campana"
        className={`relative flex size-tactil items-center justify-center focus-visible:outline-2 focus-visible:outline-primario ${
          sinRecuadro ? "rounded-full hover:bg-primario-suave" : "rounded-control border border-borde bg-superficie hover:bg-fondo"
        }`}
      >
        <Icono nombre="campana" />
        {nuevas > 0 && (
          <span className="absolute -top-1.5 -right-1.5 flex min-w-5 items-center justify-center rounded-full bg-error px-1 text-[11px] font-semibold text-white">
            {nuevas > 9 ? "9+" : nuevas}
          </span>
        )}
      </button>

      {abierto && (
        <div
          id={idPanel}
          className="absolute top-full right-0 z-40 mt-2 flex w-[min(22rem,calc(100vw-2rem))] flex-col rounded-tarjeta border border-borde bg-superficie shadow-lg"
        >
          <header className="flex items-center justify-between border-b border-borde px-4 py-3">
            <h2 className="font-semibold">Notificaciones</h2>
            <span className="text-xs text-texto-suave">{lista.length} en total</span>
          </header>

          {lista.length === 0 ? (
            <p className="flex items-center gap-2 p-4 text-sm text-texto-suave">
              <Icono nombre="check" className="size-5 text-exito" />
              Todo al día. No hay avisos.
            </p>
          ) : (
            <ul className="flex max-h-96 flex-col overflow-y-auto p-1">
              {lista.map((notificacion) => (
                <li key={notificacion.id}>
                  <ItemNotificacion notificacion={notificacion} onNavegar={cerrar} />
                </li>
              ))}
            </ul>
          )}

        </div>
      )}
    </div>
  );
}
