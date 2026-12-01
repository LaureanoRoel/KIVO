"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import Icono from "@/components/atomos/Icono";

// Avisos breves abajo de la pantalla (snackbar, #6). Uno a la vez; se ocultan solos a los 4 s.
// Uso: const { mostrarAviso } = useAvisos(); mostrarAviso({ mensaje: "…", tono: "error" })
const AvisosContext = createContext(null);
const DURACION_MS = 4000;

// Toast del UI Kit (#89): verde con tilde para lo que salió bien, rojo para errores.
const TONOS = {
  error: { clases: "bg-error-texto text-white", icono: "alerta", rol: "alert" },
  exito: { clases: "bg-exito text-white", icono: "check", rol: "status" },
  neutro: { clases: "bg-primario text-white", icono: "campana", rol: "status" },
};

export function AvisosProvider({ children }) {
  const [aviso, setAviso] = useState(null);

  const mostrarAviso = useCallback(({ mensaje, tono = "neutro" }) => {
    setAviso({ mensaje, tono, id: Date.now() }); // id: si llega el mismo mensaje, reinicia los 4 s
  }, []);

  useEffect(() => {
    if (!aviso) return;
    const temporizador = setTimeout(() => setAviso(null), DURACION_MS);
    return () => clearTimeout(temporizador);
  }, [aviso]);

  const valor = useMemo(() => ({ mostrarAviso }), [mostrarAviso]);
  const estilo = aviso && TONOS[aviso.tono];

  return (
    <AvisosContext.Provider value={valor}>
      {children}
      {/* Arriba de la barra inferior en mobile; abajo al centro en desktop */}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 lg:bottom-6">
        {aviso && (
          <p
            key={aviso.id}
            role={estilo.rol}
            className={`pointer-events-auto flex w-full max-w-movil items-center gap-3 rounded-tarjeta p-4 text-sm font-medium shadow-lg lg:max-w-md ${estilo.clases}`}
          >
            <Icono nombre={estilo.icono} className="size-5" />
            {aviso.mensaje}
          </p>
        )}
      </div>
    </AvisosContext.Provider>
  );
}

export function useAvisos() {
  const contexto = useContext(AvisosContext);
  if (!contexto) throw new Error("useAvisos se tiene que usar dentro de <AvisosProvider>.");
  return contexto;
}
