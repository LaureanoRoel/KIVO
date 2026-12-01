"use client";

import { useEffect, useState } from "react";
import { EVENTO_PEDIDOS, obtenerPedidos } from "@/services/pedidos";

// Cuántos pedidos están en Recibido (los nuevos, que falta confirmar), para el contador de "Pedidos" de la barra
// lateral (nuevo diseño). Se vuelve a pedir al cambiar de pantalla o de emprendimiento y cuando un pedido cambia
// (EVENTO_PEDIDOS, por ejemplo al confirmarlo desde el tablero). Si falla la red, no se muestra: no es motivo
// para romper la barra.
export function useRecibidos(emprendimientoId, rutaActual) {
  const [cantidad, setCantidad] = useState(0);
  const [cambios, setCambios] = useState(0);

  useEffect(() => {
    const alCambiar = () => setCambios((n) => n + 1);
    window.addEventListener(EVENTO_PEDIDOS, alCambiar);
    return () => window.removeEventListener(EVENTO_PEDIDOS, alCambiar);
  }, []);

  useEffect(() => {
    let vigente = true;
    obtenerPedidos(emprendimientoId)
      .then((pedidos) => vigente && setCantidad(pedidos.filter((p) => p.estado === "recibido").length))
      .catch(() => vigente && setCantidad(0));
    return () => {
      vigente = false;
    };
  }, [emprendimientoId, rutaActual, cambios]);

  return cantidad;
}
