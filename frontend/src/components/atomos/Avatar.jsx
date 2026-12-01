import Image from "next/image";
import { iniciales } from "@/lib/formato";

// mini: la lista del selector de emprendimientos (32 px, como en el diseño).
const TAMANOS = { mini: "size-8 text-xs", chico: "size-10 text-sm", mediano: "size-12 text-base", grande: "size-20 text-2xl" };
const PIXELES = { mini: 32, chico: 40, mediano: 48, grande: 80 };

// Logo del emprendimiento o, si no tiene, círculo con sus iniciales (#17, #19).
// `unoptimized`: el logo es una imagen local (data URL) y no pasa por el optimizador de Next.
export default function Avatar({ nombre, imagen, tamano = "mediano" }) {
  if (imagen) {
    return (
      <Image
        src={imagen}
        alt={`Logo de ${nombre}`}
        width={PIXELES[tamano]}
        height={PIXELES[tamano]}
        unoptimized
        className={`${TAMANOS[tamano]} shrink-0 rounded-full border border-borde object-cover`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${TAMANOS[tamano]} flex shrink-0 items-center justify-center rounded-full bg-primario font-semibold text-white`}
    >
      {iniciales(nombre)}
    </span>
  );
}
