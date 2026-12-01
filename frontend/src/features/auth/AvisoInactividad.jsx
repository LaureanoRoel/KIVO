"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Boton from "@/components/atomos/Boton";
import Icono from "@/components/atomos/Icono";
import { useSesion } from "@/features/auth/SesionContext";
import { AVISO_MS, CLAVE_ACTIVIDAD, LIMITE_MS, MINUTOS_SIN_ACTIVIDAD, marcarActividad, tiempoSinActividad } from "@/services/inactividad";

// Lo que cuenta como "estar usando la app". Se escucha en la fase de captura para enterarse también del scroll de las
// listas internas (el evento scroll no sube hasta window).
const EVENTOS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"];
const REVISAR_CADA_MS = 1000;

// El reloj de una sesión. key={usuario}: con cada sesión nueva arranca de cero.
// - A los 14 minutos sin actividad (en ninguna pestaña) aparece "¿Seguís ahí?" con la cuenta regresiva.
// - "Seguir conectado", Escape o un clic afuera del aviso: sigue todo igual. Mientras el aviso está abierto, mover el
//   mouse no alcanza (así no se va solo sin que nadie lo lea); si se usa Kivo en otra pestaña, sí se va solo.
// - A los 15 minutos se cierra la sesión y la pantalla de ingreso explica por qué (motivoCierre "inactividad").
function RelojDeInactividad() {
  const router = useRouter();
  const { salir, cerrarPorInactividad } = useSesion();
  // Segundos que faltan para el cierre mientras se muestra el aviso; null = sin aviso.
  const [restante, setRestante] = useState(null);
  const conAviso = restante !== null;
  const avisando = useRef(false);
  const dialogo = useRef(null);
  const botonSeguir = useRef(null);

  useEffect(() => {
    let cerrando = false;
    const alUsar = () => {
      if (!avisando.current) marcarActividad();
    };
    const revisar = () => {
      if (cerrando) return;
      const quedan = LIMITE_MS - (tiempoSinActividad() ?? 0);
      if (quedan <= 0) {
        cerrando = true;
        avisando.current = false;
        setRestante(null);
        cerrarPorInactividad();
        return;
      }
      avisando.current = quedan <= AVISO_MS;
      setRestante(avisando.current ? Math.ceil(quedan / 1000) : null);
    };
    // Con la pestaña en segundo plano el navegador demora los temporizadores: al volver se revisa enseguida.
    const alVolver = () => document.visibilityState === "visible" && revisar();
    // Actividad en otra pestaña (o la cerraron por inactividad allá).
    const alCambiarOtraPestana = (evento) => evento.key === CLAVE_ACTIVIDAD && revisar();

    for (const evento of EVENTOS) window.addEventListener(evento, alUsar, { capture: true, passive: true });
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("storage", alCambiarOtraPestana);
    const intervalo = setInterval(revisar, REVISAR_CADA_MS);
    return () => {
      for (const evento of EVENTOS) window.removeEventListener(evento, alUsar, { capture: true });
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("storage", alCambiarOtraPestana);
      clearInterval(intervalo);
    };
  }, [cerrarPorInactividad]);

  // <dialog> nativo con showModal: queda arriba de todo (también del recorrido guiado), el resto de la página no se
  // puede tocar y el foco va a "Seguir conectado", que es lo más probable.
  useEffect(() => {
    const elemento = dialogo.current;
    if (conAviso && !elemento.open) {
      elemento.showModal();
      botonSeguir.current?.focus();
    } else if (!conAviso && elemento.open) {
      elemento.close();
    }
  }, [conAviso]);

  function seguir() {
    marcarActividad({ guardarYa: true });
    avisando.current = false;
    setRestante(null);
  }

  async function cerrarAhora() {
    avisando.current = false;
    setRestante(null);
    await salir();
    router.replace("/acceso");
  }

  const segundos = restante ?? AVISO_MS / 1000;

  return (
    <dialog
      ref={dialogo}
      aria-labelledby="inactividad-titulo"
      aria-describedby="inactividad-texto"
      // Escape: la persona está, así que sigue conectada (sin esto el navegador cerraría el aviso sin avisarnos).
      onCancel={(evento) => {
        evento.preventDefault();
        seguir();
      }}
      // Un clic en el fondo, afuera de la caja, también es un "sigo acá".
      onClick={(evento) => evento.target === dialogo.current && seguir()}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] max-w-none rounded-tarjeta border border-borde bg-superficie p-0 text-texto shadow-xl backdrop:bg-black/30 backdrop:backdrop-blur-sm"
    >
      <div className="flex flex-col items-center gap-4 p-6 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-lila-suave text-lila-fuerte">
          <Icono nombre="reloj" className="size-7" />
        </span>
        <h2 id="inactividad-titulo" className="text-xl font-semibold">
          ¿Seguís ahí?
        </h2>
        <p id="inactividad-texto" className="text-texto-suave">
          Por seguridad, la sesión se cierra después de {MINUTOS_SIN_ACTIVIDAD} minutos sin actividad. La tuya se va a cerrar
          en{" "}
          <strong className="font-semibold text-texto tabular-nums">
            {segundos} {segundos === 1 ? "segundo" : "segundos"}
          </strong>
          .
        </p>
        <div className="flex w-full flex-col gap-2">
          <Boton ref={botonSeguir} anchoCompleto onClick={seguir}>
            Seguir conectado
          </Boton>
          <Boton variante="secundario" anchoCompleto onClick={cerrarAhora}>
            Cerrar sesión
          </Boton>
        </div>
      </div>
    </dialog>
  );
}

// Cierre de sesión por inactividad (services/inactividad.js). Va en el layout raíz, dentro de la sesión, y solo
// trabaja con alguien adentro.
export default function AvisoInactividad() {
  const { sesion } = useSesion();
  if (!sesion) return null;
  return <RelojDeInactividad key={sesion.usuario.id} />;
}
