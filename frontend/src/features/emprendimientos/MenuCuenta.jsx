"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/atomos/Avatar";
import Icono from "@/components/atomos/Icono";
import { useSesion } from "@/features/auth/SesionContext";
import EnlaceCrearEmprendimiento from "@/features/emprendimientos/EnlaceCrearEmprendimiento";
import ListaEmprendimientos from "@/features/emprendimientos/ListaEmprendimientos";
import { useElegirEmprendimiento } from "@/features/emprendimientos/useElegirEmprendimiento";
import { usePedidosEnCurso } from "@/features/emprendimientos/usePedidosEnCurso";

// Acciones chicas del desplegable ("Cerrar", "Configuración", "Cerrar sesión"): texto gris en negrita, como el
// diseño, con 48 px de alto para tocarlas cómodo.
const accion =
  "flex min-h-tactil items-center gap-1.5 rounded-control px-2 text-xs font-semibold text-texto-suave hover:bg-fondo hover:text-texto focus-visible:outline-2 focus-visible:outline-primario";

// Perfil del emprendimiento arriba a la derecha (nuevo diseño, "Mi cuenta · Cambiar emprendimiento"): la bolita
// con el logo o las iniciales abre "Mis emprendimientos" para cambiar de uno a otro (hasta 3), "+ Agregar
// emprendimiento" y, abajo, Configuración (con el engranaje) y Cerrar sesión. Se cierra al elegir, con "Cerrar",
// al tocar afuera o con Escape. Es un "disclosure": un botón con aria-expanded que muestra u oculta el panel.
export default function MenuCuenta({ onCerrarSesion }) {
  const { sesion, emprendimientoActivo } = useSesion();
  const [abierto, setAbierto] = useState(false);
  const { eligiendo, error, elegir } = useElegirEmprendimiento(() => setAbierto(false));
  const conteos = usePedidosEnCurso(sesion.emprendimientos, sesion.emprendimientoActivoId, abierto);
  const contenedor = useRef(null);
  const boton = useRef(null);
  const idPanel = useId();

  useEffect(() => {
    if (!abierto) return;
    const alTocarAfuera = (evento) => {
      if (!contenedor.current?.contains(evento.target)) setAbierto(false);
    };
    const alTeclado = (evento) => {
      if (evento.key !== "Escape") return;
      setAbierto(false);
      boton.current?.focus(); // el foco vuelve a donde estaba
    };
    document.addEventListener("pointerdown", alTocarAfuera);
    document.addEventListener("keydown", alTeclado);
    return () => {
      document.removeEventListener("pointerdown", alTocarAfuera);
      document.removeEventListener("keydown", alTeclado);
    };
  }, [abierto]);

  return (
    <div ref={contenedor} className="relative">
      <button
        ref={boton}
        type="button"
        onClick={() => setAbierto((valor) => !valor)}
        aria-expanded={abierto}
        aria-controls={idPanel}
        aria-label={`${emprendimientoActivo.nombre}: tus emprendimientos y configuración`}
        data-recorrido="cuenta"
        className="flex size-tactil items-center justify-center rounded-full ring-offset-2 hover:ring-2 hover:ring-borde focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario"
      >
        <Avatar nombre={emprendimientoActivo.nombre} imagen={emprendimientoActivo.logoUrl} tamano="mediano" />
      </button>

      {abierto && (
        <div id={idPanel} className="absolute top-full right-0 z-30 mt-2 flex w-[19rem] flex-col gap-3 rounded-xl border border-borde bg-superficie p-3 shadow-lg">
          <div className="flex items-start justify-between gap-2 pl-1">
            <div className="pt-1">
              <p className="font-semibold">Mis emprendimientos</p>
              <p className="text-xs text-texto-suave">Elegí con cuál querés trabajar.</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setAbierto(false);
                boton.current?.focus();
              }}
              className={`${accion} -mt-2 -mr-1 shrink-0 font-medium`}
            >
              Cerrar
            </button>
          </div>
          <ListaEmprendimientos
            emprendimientos={sesion.emprendimientos}
            activoId={sesion.emprendimientoActivoId}
            eligiendoId={eligiendo}
            onElegir={elegir}
            pedidosEnCurso={conteos}
          />
          {error && (
            <p role="alert" className="rounded-control bg-error-suave p-3 text-sm text-error-texto">
              {error}
            </p>
          )}
          <EnlaceCrearEmprendimiento cantidad={sesion.emprendimientos.length} onNavegar={() => setAbierto(false)} />
          <div className="-mb-2 flex items-center justify-between gap-2 border-t border-borde pt-1">
            <Link href="/configuracion" onClick={() => setAbierto(false)} className={accion}>
              <Icono nombre="configuracion" className="size-4" />
              Configuración
            </Link>
            <button type="button" onClick={onCerrarSesion} className={accion}>
              Cerrar sesión
              <span className="sr-only"> de {sesion.usuario.nombre}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
