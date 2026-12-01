"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import EstadoError from "@/components/moleculas/EstadoError";
import EstadoVacio from "@/components/moleculas/EstadoVacio";
import PantallaCarga from "@/components/moleculas/PantallaCarga";
import { useSesion } from "@/features/auth/SesionContext";
import Conversacion from "@/features/bandeja/Conversacion";
import FichaContacto from "@/features/bandeja/FichaContacto";
import ListaConversaciones from "@/features/bandeja/ListaConversaciones";
import NumeroDelEmprendimiento from "@/features/bandeja/NumeroDelEmprendimiento";
import { obtenerConversaciones } from "@/services/bandeja";

// La lista se vuelve a pedir cada tanto (llegan charlas nuevas por WhatsApp), solo si la pestaña está a la vista.
const CADA_MS = 20000;
// Alto de los paneles en escritorio: la pantalla menos la barra de arriba y el título (cada uno con su scroll).
const ALTO_PANEL = "lg:h-[calc(100dvh-12rem)] lg:min-h-[30rem]";

function Bandeja({ emprendimientoId, numeroDeOperaciones }) {
  const router = useRouter();
  const parametros = useSearchParams();
  const seleccionadaId = parametros.get("c");
  const [estado, setEstado] = useState({ cargando: true, error: null, aviso: null, conversaciones: [] });
  const [intento, setIntento] = useState(0);
  const [soloNoLeidas, setSoloNoLeidas] = useState(false);

  useEffect(() => {
    let vigente = true;
    const cargar = () =>
      obtenerConversaciones(emprendimientoId)
        .then((conversaciones) => vigente && setEstado({ cargando: false, error: null, aviso: null, conversaciones }))
        .catch(
          (error) =>
            vigente &&
            setEstado((actual) => ({
              ...actual,
              cargando: false,
              // NoDisponible: la API todavía no tiene la bandeja. Se avisa, no es una falla.
              aviso: error.name === "NoDisponible" ? error.message : null,
              error: error.name === "NoDisponible" ? null : error.message,
            })),
        );
    cargar();
    const intervalo = setInterval(() => document.visibilityState === "visible" && cargar(), CADA_MS);
    return () => {
      vigente = false;
      clearInterval(intervalo);
    };
  }, [emprendimientoId, intento]);

  // La charla elegida va en la URL (?c=…): se puede volver atrás y compartir el link.
  const elegir = (id) => router.replace(id ? `/bandeja?c=${encodeURIComponent(id)}` : "/bandeja", { scroll: false });

  // Lo que cambia en una charla (leída, IA, etapa, notas, último mensaje) se refleja en la lista sin volver a pedirla.
  const cambiar = useCallback(
    (id, cambios) =>
      setEstado((actual) => ({
        ...actual,
        conversaciones: actual.conversaciones.map((c) => (c.id === id ? { ...c, ...cambios, contacto: { ...c.contacto, ...cambios.contacto } } : c)),
      })),
    [],
  );
  const cambiarElegida = useCallback((cambios) => cambiar(seleccionadaId, cambios), [cambiar, seleccionadaId]);

  if (estado.cargando) return <PantallaCarga mensaje="Buscando tus charlas…" />;

  const seleccionada = estado.conversaciones.find((c) => c.id === seleccionadaId) ?? null;
  const noLeidas = estado.conversaciones.filter((c) => c.noLeidos > 0).length;
  const visibles = soloNoLeidas ? estado.conversaciones.filter((c) => c.noLeidos > 0 || c.id === seleccionadaId) : estado.conversaciones;

  return (
    // En el celular, la columna de 360 px de la grilla de UX (como las demás pantallas); desde lg, todo el ancho.
    <main className="mx-auto flex w-full max-w-movil flex-1 flex-col gap-4 px-4 py-4 lg:max-w-none lg:gap-6 lg:px-8 lg:py-8">
      {/* En el celular, con una charla abierta, el título se esconde para dejarle lugar */}
      <header className={`flex flex-col gap-1 ${seleccionada ? "max-lg:hidden" : ""}`}>
        <h1 className="text-titulo">WhatsApp</h1>
        <p className="text-texto-suave">Las charlas con tus clientes. La IA arma los pedidos y contesta; vos podés escribir cuando quieras.</p>
      </header>

      {/* El número del emprendimiento, a la vista (en el celular, se esconde con una charla abierta) */}
      <NumeroDelEmprendimiento emprendimientoId={emprendimientoId} numeroDeOperaciones={numeroDeOperaciones} className={seleccionada ? "max-lg:hidden" : ""} />

      {estado.aviso ? (
        <p role="status" className="rounded-tarjeta bg-lila-suave p-4 text-sm lg:max-w-2xl">
          {estado.aviso}
        </p>
      ) : estado.error ? (
        <div className="lg:max-w-2xl">
          <EstadoError mensaje={estado.error} onReintentar={() => setIntento((n) => n + 1)} />
        </div>
      ) : estado.conversaciones.length === 0 ? (
        <div className="lg:max-w-2xl">
          <EstadoVacio icono="burbuja" titulo="Todavía no hay charlas." texto="Cuando un cliente te escriba por WhatsApp, la vas a ver acá." />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-12 lg:gap-6">
          <ListaConversaciones
            className={`${ALTO_PANEL} lg:col-span-4 xl:col-span-3 ${seleccionada ? "max-lg:hidden" : ""}`}
            conversaciones={visibles}
            seleccionadaId={seleccionadaId}
            onElegir={elegir}
            soloNoLeidas={soloNoLeidas}
            onSoloNoLeidas={setSoloNoLeidas}
            noLeidas={noLeidas}
          />
          {seleccionada ? (
            <>
              <Conversacion
                key={seleccionada.id}
                className={`h-[calc(100dvh-11rem)] min-h-[26rem] ${ALTO_PANEL} lg:col-span-8 xl:col-span-6`}
                conversacion={seleccionada}
                emprendimientoId={emprendimientoId}
                onVolver={() => elegir(null)}
                onCambio={cambiarElegida}
              />
              {/* En xl, tercera columna; antes, abajo de la charla */}
              <FichaContacto
                key={`ficha-${seleccionada.id}`}
                className="lg:col-span-12 xl:col-span-3 xl:h-[calc(100dvh-12rem)] xl:min-h-[30rem] xl:overflow-y-auto"
                conversacion={seleccionada}
                emprendimientoId={emprendimientoId}
                onCambio={cambiarElegida}
              />
            </>
          ) : (
            <p className={`${ALTO_PANEL} flex items-center justify-center rounded-tarjeta border border-dashed border-borde p-6 text-center text-texto-suave max-lg:hidden lg:col-span-8 xl:col-span-9`}>
              Elegí una charla para leerla y contestar.
            </p>
          )}
        </div>
      )}
    </main>
  );
}

// Bandeja de WhatsApp ("Conectá con tus clientes" → WhatsApp): las charlas que llegan por el webhook, con la IA que
// arma pedidos y contesta (backend: /api/inbox). En escritorio: lista, charla y ficha del contacto; en el celular, la
// lista y, al tocar una, la charla. Empieza de cero al cambiar de emprendimiento (key).
export default function PantallaBandeja() {
  const { emprendimientoActivo } = useSesion();
  return <Bandeja key={emprendimientoActivo.id} emprendimientoId={emprendimientoActivo.id} numeroDeOperaciones={emprendimientoActivo.whatsapp} />;
}
