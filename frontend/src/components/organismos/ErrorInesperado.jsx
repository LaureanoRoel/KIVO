"use client";

import { useEffect } from "react";
import Link from "next/link";
import Boton, { clasesBoton } from "@/components/atomos/Boton";
import Icono from "@/components/atomos/Icono";

// Lo que se ve si una pantalla se rompe al dibujarse (un error de la app, no de la persona): qué pasó, que lo guardado
// no se perdió y cómo seguir. Lo usan app/error.jsx y app/(app)/error.jsx, los límites de error de Next.
// reintentar: el retry() de Next 16, que vuelve a pedir y a dibujar la pantalla.
export default function ErrorInesperado({ error, reintentar }) {
  useEffect(() => {
    console.error(error); // queda el detalle técnico en la consola, para quien esté probando
  }, [error]);

  return (
    <div role="alert" className="mx-auto flex w-full max-w-md flex-col items-center gap-4 px-4 py-16 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-error-suave text-error-texto">
        <Icono nombre="alerta" className="size-7" />
      </span>
      <h1 className="text-titulo">Algo falló al mostrar esta pantalla</h1>
      <p className="text-texto-suave">
        Fue un error de la app, no algo que hiciste vos. Lo que ya habías guardado no se perdió. Probá de nuevo; si vuelve a
        pasar, recargá la página.
      </p>
      {/* Errores del servidor: Next les pone un código para encontrarlos en sus registros */}
      {error?.digest && <p className="text-xs text-texto-suave">Código del error: {error.digest}</p>}
      <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
        <Boton onClick={reintentar}>Reintentar</Boton>
        <Link href="/" className={clasesBoton({ variante: "secundario" })}>
          Ir al inicio
        </Link>
      </div>
    </div>
  );
}
