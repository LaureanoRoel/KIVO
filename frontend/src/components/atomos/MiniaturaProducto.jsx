"use client";

import { useState } from "react";
import Image from "next/image";
import Icono from "@/components/atomos/Icono";

// chico: el selector de productos de Nuevo pedido; mediano: la miniatura del UI Kit (48 × 48, radio 8 px, #125);
// grande: la vista previa del formulario de producto.
const TAMANOS = { chico: ["size-10", 40], mediano: ["size-12", 48], grande: ["size-20", 80] };

// Foto del producto (contrato, fila 7) o, si no tiene o no carga, el ícono de imagen.
// alt vacío por defecto: casi siempre va al lado del nombre del producto, que ya lo dice.
// `unoptimized`: la foto viene de Supabase Storage (o es un data URL en el modo de prueba) y no pasa por el
// optimizador de Next (así no hace falta configurar dominios).
export default function MiniaturaProducto({ imagen, tamano = "mediano", alt = "", className = "" }) {
  const [fallida, setFallida] = useState(null); // la URL que no cargó (si cambia la foto, se vuelve a intentar)
  const [clase, pixeles] = TAMANOS[tamano];

  if (imagen && imagen !== fallida) {
    return (
      <Image
        src={imagen}
        alt={alt}
        width={pixeles}
        height={pixeles}
        unoptimized
        onError={() => setFallida(imagen)}
        className={`${clase} shrink-0 rounded-control border border-borde bg-fondo object-cover ${className}`}
      />
    );
  }
  return (
    <span aria-hidden="true" className={`flex ${clase} shrink-0 items-center justify-center rounded-control bg-fondo text-texto-suave ${className}`}>
      <Icono nombre="imagen" />
    </span>
  );
}
