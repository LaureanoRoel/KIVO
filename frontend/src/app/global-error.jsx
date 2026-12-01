"use client"; // los límites de error de Next son componentes de cliente

import { useEffect } from "react";
import Boton from "@/components/atomos/Boton";
import "./globals.css";

// Último recurso: si falla el propio layout raíz (la sesión, los avisos), Next muestra esto en lugar de toda la app.
// Reemplaza a layout.jsx, así que trae su <html>, su <body> y los estilos. El título va con <title> de React: acá no
// se puede exportar metadata.
export default function ErrorGeneral({ error, retry }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="es">
      <body className="flex min-h-screen items-center justify-center p-4 font-sans">
        <title>Algo falló · Kivo</title>
        <div role="alert" className="flex max-w-md flex-col items-center gap-4 text-center">
          <h1 className="text-titulo">Kivo no pudo abrirse</h1>
          <p className="text-texto-suave">
            Hubo un error inesperado al cargar la app. Lo que ya habías guardado no se perdió. Probá de nuevo; si sigue
            pasando, recargá la página en unos minutos.
          </p>
          <Boton onClick={retry}>Reintentar</Boton>
        </div>
      </body>
    </html>
  );
}
