"use client";

import { useEffect, useState } from "react";
import { EVENTO_BANDEJA, obtenerConversaciones } from "@/services/bandeja";

// Cuántas charlas de WhatsApp tienen mensajes sin leer, para el número de "WhatsApp" en el menú. Se vuelve a contar
// al cambiar de pantalla, cuando la Bandeja avisa que cambió algo (EVENTO_BANDEJA) y cada minuto (si la pestaña está
// a la vista). Si la bandeja no está disponible, 0.
export function useNoLeidos(emprendimientoId, rutaActual) {
  const [cantidad, setCantidad] = useState(0);
  useEffect(() => {
    let vigente = true;
    const contar = () =>
      obtenerConversaciones(emprendimientoId, { noLeidas: true })
        .then((lista) => vigente && setCantidad(lista.length))
        .catch(() => vigente && setCantidad(0));
    contar();
    const intervalo = setInterval(() => document.visibilityState === "visible" && contar(), 60000);
    window.addEventListener(EVENTO_BANDEJA, contar);
    return () => {
      vigente = false;
      clearInterval(intervalo);
      window.removeEventListener(EVENTO_BANDEJA, contar);
    };
  }, [emprendimientoId, rutaActual]);
  return cantidad;
}
