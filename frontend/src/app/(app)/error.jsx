"use client"; // los límites de error de Next son componentes de cliente

import ErrorInesperado from "@/components/organismos/ErrorInesperado";

// Una pantalla de la app se rompió al dibujarse: el aviso va en el lugar de esa pantalla y la navegación (barra lateral
// o barra de abajo) queda, porque el layout de (app) está afuera de este límite.
export default function ErrorEnLaApp({ error, retry }) {
  return (
    <main className="flex flex-1 items-center justify-center">
      <ErrorInesperado error={error} reintentar={retry} />
    </main>
  );
}
