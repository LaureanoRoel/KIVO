"use client";

import { useState } from "react";
import Image from "next/image";
import Icono from "@/components/atomos/Icono";

// Foto grande del producto (tarjeta de Mi catálogo y "Consultar"). Ocupa el ancho que le dé className y la
// proporción la pone el padre (aspect-*): la foto se recorta al centro (object-cover) para que todas las tarjetas
// queden parejas. Sin foto, o si no carga, el ícono de imagen. Igual que MiniaturaProducto, va sin el optimizador de
// Next (unoptimized): la foto viene de Supabase Storage o, en el modo de prueba, es un data URL.
export default function FotoProducto({ imagen, alt = "", className = "", sizes = "(min-width: 64rem) 18rem, 7rem" }) {
  const [fallida, setFallida] = useState(null); // la URL que no cargó (si cambia la foto, se vuelve a intentar)

  return (
    <span className={`relative block overflow-hidden rounded-control bg-fondo ${className}`}>
      {imagen && imagen !== fallida ? (
        <Image src={imagen} alt={alt} fill sizes={sizes} unoptimized onError={() => setFallida(imagen)} className="object-cover" />
      ) : (
        <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-texto-suave">
          <Icono nombre="imagen" className="size-8" />
        </span>
      )}
    </span>
  );
}
