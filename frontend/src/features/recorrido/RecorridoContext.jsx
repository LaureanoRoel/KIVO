"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSesion } from "@/features/auth/SesionContext";
import RecorridoGuiado from "@/features/recorrido/RecorridoGuiado";
import { PASOS } from "@/features/recorrido/pasos";
import { useMediaQuery } from "@/lib/useMediaQuery";

const RecorridoContext = createContext(null);

// Lo que tarda en aparecer solo la primera vez: deja que el Inicio se dibuje antes.
const DEMORA_PRIMERA_VEZ_MS = 600;

// Índice del paso en la lista de esta pantalla. Si ese paso no existe acá (ej. uno solo de escritorio y se achicó la
// ventana en el medio), sigue con el próximo que sí exista.
function indiceDe(pasos, pasoId) {
  const directo = pasos.findIndex((p) => p.id === pasoId);
  if (directo !== -1) return directo;
  const posicion = PASOS.findIndex((p) => p.id === pasoId);
  const siguiente = pasos.findIndex((p) => PASOS.indexOf(p) > posicion);
  return siguiente === -1 ? pasos.length - 1 : siguiente;
}

// Recorrido guiado (onboarding). Va en el layout raíz, dentro de la sesión, para que siga abierto mientras pasa de
// una pantalla a otra (también desde "Configuración inicial", que usa el marco de la app con su "Ayuda").
// - Arranca solo la primera vez que alguien entra a la app (<ArranqueRecorrido />, en el layout de (app)) y, cuando
//   lo termina o lo omite, no vuelve a aparecer: queda guardado en su cuenta (ver services/recorrido-visto.js).
// - "Ayuda" (barra lateral en escritorio; Ajustes en el celular) lo vuelve a abrir con iniciar().
// - Solo se muestra con sesión y un emprendimiento abierto.
export function RecorridoProvider({ children }) {
  const { sesion, emprendimientoActivo, marcarRecorridoVisto } = useSesion();
  const router = useRouter();
  const rutaActual = usePathname();
  const esEscritorio = useMediaQuery("(min-width: 64rem)");
  // pasoId y no un número: la lista de pasos cambia entre escritorio y celular. usuarioId: si la sesión se cierra
  // en el medio (por ejemplo, venció), el recorrido no queda abierto para otra cuenta.
  const [recorrido, setRecorrido] = useState({ activo: false, pasoId: null, rutaInicio: null, usuarioId: null });
  const focoPrevio = useRef(null);

  const usuario = sesion?.usuario ?? null;
  const activo = recorrido.activo && Boolean(emprendimientoActivo) && usuario?.id === recorrido.usuarioId;
  const pasos = useMemo(() => PASOS.filter((p) => !p.solo || p.solo === (esEscritorio ? "escritorio" : "movil")), [esEscritorio]);
  const indice = indiceDe(pasos, recorrido.pasoId);

  const usuarioId = usuario?.id ?? null;
  const iniciar = useCallback(() => {
    focoPrevio.current = document.activeElement;
    setRecorrido({ activo: true, pasoId: PASOS[0].id, rutaInicio: window.location.pathname, usuarioId });
  }, [usuarioId]);

  const visto = Boolean(usuario?.recorridoVisto);
  const arrancarSiNoLoVio = useCallback(() => {
    if (!visto) iniciar();
  }, [visto, iniciar]);

  const irA = useCallback(
    (nuevoIndice) => {
      const destino = pasos[nuevoIndice];
      setRecorrido((actual) => ({ ...actual, pasoId: destino.id }));
      if (destino.ruta && destino.ruta !== window.location.pathname) router.push(destino.ruta);
    },
    [pasos, router],
  );

  // Terminado u omitido: no vuelve a aparecer solo, y se vuelve a la pantalla donde empezó.
  const terminar = useCallback(() => {
    const { rutaInicio } = recorrido;
    setRecorrido({ activo: false, pasoId: null, rutaInicio: null, usuarioId: null });
    marcarRecorridoVisto();
    if (rutaInicio && rutaInicio !== window.location.pathname) router.push(rutaInicio);
  }, [recorrido, marcarRecorridoVisto, router]);

  const siguiente = useCallback(() => (indice + 1 < pasos.length ? irA(indice + 1) : terminar()), [indice, pasos.length, irA, terminar]);
  const anterior = useCallback(() => indice > 0 && irA(indice - 1), [indice, irA]);

  // Al cerrar, el foco vuelve a donde estaba (ej. al botón "Ayuda"), si sigue en pantalla.
  useEffect(() => {
    if (activo || !focoPrevio.current) return;
    const anteriorFoco = focoPrevio.current;
    focoPrevio.current = null;
    if (anteriorFoco.isConnected && anteriorFoco !== document.body) anteriorFoco.focus({ preventScroll: true });
  }, [activo]);

  const valor = useMemo(() => ({ activo, iniciar, arrancarSiNoLoVio }), [activo, iniciar, arrancarSiNoLoVio]);
  const paso = pasos[indice];

  return (
    <RecorridoContext.Provider value={valor}>
      {children}
      {activo && paso && (
        <RecorridoGuiado
          paso={paso}
          numero={indice + 1}
          total={pasos.length}
          rutaActual={rutaActual}
          esEscritorio={esEscritorio}
          nombre={usuario.nombre.split(" ")[0]}
          onSiguiente={siguiente}
          onAnterior={anterior}
          onOmitir={terminar}
        />
      )}
    </RecorridoContext.Provider>
  );
}

export function useRecorrido() {
  const contexto = useContext(RecorridoContext);
  if (!contexto) throw new Error("useRecorrido se tiene que usar dentro de <RecorridoProvider>.");
  return contexto;
}

// La primera vez que alguien entra a la app, el recorrido arranca solo. Va en el layout de (app), adentro de
// RutaProtegida (ya hay sesión y emprendimiento). En "Configuración inicial" no está, para no cortarla.
export function ArranqueRecorrido() {
  const { arrancarSiNoLoVio } = useRecorrido();
  useEffect(() => {
    const temporizador = setTimeout(arrancarSiNoLoVio, DEMORA_PRIMERA_VEZ_MS);
    return () => clearTimeout(temporizador);
  }, [arrancarSiNoLoVio]);
  return null;
}
