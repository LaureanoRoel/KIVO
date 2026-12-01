"use client";

import { useEffect, useRef } from "react";
import Icono from "@/components/atomos/Icono";

const VARIANTES = {
  // Modal centrado (ej. "Stock insuficiente", #6)
  centro: "m-auto w-[min(28rem,calc(100vw-2rem))] rounded-tarjeta",
  // Modal centrado y ancho (detalle del pedido en desktop: se decidió en la reunión de diseño del 2026-11-23)
  amplio: "m-auto w-[min(40rem,calc(100vw-2rem))] max-h-[90dvh] rounded-tarjeta",
  // Panel inferior / bottom sheet (ej. detalle del pedido en mobile, #54)
  inferior: "mx-auto mt-auto mb-0 w-full max-w-movil rounded-t-3xl max-h-[88dvh]",
};

// Diálogo con el elemento nativo <dialog>: el navegador maneja el foco, Escape y el fondo.
// `backdrop:` es una variante de Tailwind para estilizar el fondo detrás del diálogo: lo oscurece y lo desenfoca
// (backdrop-blur), para que la atención quede en el diálogo (pedido del equipo en la reunión del 2026-11-23).
// antetitulo y descripcion (opcionales): la línea chica de arriba del título y la de abajo, como en "Elegir del
// catálogo" de Yamila ("AGREGAR A UN PEDIDO" / "Elegí la variante y la cantidad").
export default function Dialogo({ abierto, onCerrar, titulo, antetitulo, descripcion, variante = "centro", children }) {
  const dialogo = useRef(null);

  useEffect(() => {
    const elemento = dialogo.current;
    if (abierto && !elemento.open) elemento.showModal();
    if (!abierto && elemento.open) elemento.close();
  }, [abierto]);

  return (
    <dialog
      ref={dialogo}
      onClose={onCerrar}
      // Tocar el fondo (fuera de la caja) también cierra.
      onClick={(evento) => evento.target === dialogo.current && onCerrar()}
      aria-label={titulo}
      className={`max-w-none overflow-y-auto border border-borde bg-superficie p-0 text-texto shadow-xl backdrop:bg-black/30 backdrop:backdrop-blur-sm ${VARIANTES[variante]}`}
    >
      <div className="flex flex-col gap-4 p-6">
        <header className="flex items-start justify-between gap-4">
          {variante === "inferior" && <span className="absolute top-2 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-borde" aria-hidden="true" />}
          <div className="flex flex-col gap-1">
            {antetitulo && <p className="text-xs font-semibold tracking-wider text-texto-suave uppercase">{antetitulo}</p>}
            <h2 className="text-xl font-semibold">{titulo}</h2>
            {descripcion && <p className="text-sm text-texto-suave">{descripcion}</p>}
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="-mt-2 -mr-2 flex size-tactil shrink-0 items-center justify-center rounded-control text-texto-suave hover:bg-fondo focus-visible:outline-2 focus-visible:outline-primario"
          >
            <Icono nombre="cerrar" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
