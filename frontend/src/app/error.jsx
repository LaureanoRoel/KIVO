"use client"; // los límites de error de Next son componentes de cliente

import ErrorInesperado from "@/components/organismos/ErrorInesperado";

// Si una pantalla sin la barra de la app (ingreso, registro, elegir emprendimiento) se rompe al dibujarse, en vez de la
// página de error de Next (en inglés y sin salida) se ve esto. Las de adentro de la app tienen su propio
// (app)/error.jsx, que deja la barra lateral para poder irse a otra pantalla.
export default function ErrorDePantalla({ error, retry }) {
  return (
    <main className="flex flex-1 items-center justify-center">
      <ErrorInesperado error={error} reintentar={retry} />
    </main>
  );
}
