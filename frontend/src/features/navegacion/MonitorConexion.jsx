"use client";

import { useEffect } from "react";
import { useAvisos } from "@/components/organismos/Avisos";
import { MENSAJE_SIN_CONEXION } from "@/services/red";

// Avisa cuando se corta o vuelve internet (#6, #23). No dibuja nada: usa el snackbar.
export default function MonitorConexion() {
  const { mostrarAviso } = useAvisos();

  useEffect(() => {
    const alPerder = () => mostrarAviso({ mensaje: MENSAJE_SIN_CONEXION, tono: "error" });
    const alRecuperar = () => mostrarAviso({ mensaje: "¡Volviste a tener conexión!", tono: "exito" });
    window.addEventListener("offline", alPerder);
    window.addEventListener("online", alRecuperar);
    return () => {
      window.removeEventListener("offline", alPerder);
      window.removeEventListener("online", alRecuperar);
    };
  }, [mostrarAviso]);

  return null;
}
