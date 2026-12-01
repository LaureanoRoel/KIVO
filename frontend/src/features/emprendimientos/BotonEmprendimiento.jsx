"use client";

import { useState } from "react";
import Avatar from "@/components/atomos/Avatar";
import Icono from "@/components/atomos/Icono";
import HojaEmprendimientos from "@/features/emprendimientos/HojaEmprendimientos";

// Emprendimiento activo (#85): "Tu emprendimiento" + nombre + flecha. Tocarlo abre el selector para cambiar sin
// cerrar sesión. Mobile: esquina superior izquierda (#20). Desktop: arriba de la barra lateral.
export default function BotonEmprendimiento({ emprendimiento, grande = false }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        aria-haspopup="dialog"
        aria-label={`Emprendimiento activo: ${emprendimiento.nombre}. Cambiar de emprendimiento`}
        data-recorrido="cuenta"
        className="-mx-2 flex min-h-tactil min-w-0 items-center gap-2 rounded-control px-2 text-left hover:bg-fondo focus-visible:outline-2 focus-visible:outline-primario"
      >
        <Avatar nombre={emprendimiento.nombre} imagen={emprendimiento.logoUrl} tamano={grande ? "mediano" : "chico"} />
        <span className="flex min-w-0 flex-col">
          <span className="text-xs text-texto-suave">Tu emprendimiento</span>
          <span className={`truncate font-semibold leading-tight ${grande ? "text-lg" : "text-sm"}`}>{emprendimiento.nombre}</span>
        </span>
        <Icono nombre="chevronAbajo" className="size-4 text-texto-suave" />
      </button>
      <HojaEmprendimientos abierto={abierto} onCerrar={() => setAbierto(false)} />
    </>
  );
}
