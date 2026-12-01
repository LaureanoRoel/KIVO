import Link from "next/link";
import Icono from "@/components/atomos/Icono";

// FAB tipo píldora (#20): abajo a la derecha, sobre la barra inferior. Solo mobile. Rosa como los botones de crear.
export default function BotonFlotante({ href, children }) {
  return (
    <Link
      href={href}
      data-recorrido="boton-nuevo-pedido"
      className="fixed right-4 bottom-24 z-30 flex min-h-tactil items-center gap-2 rounded-full bg-acento px-5 text-sm font-semibold text-texto shadow-lg hover:bg-acento-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario lg:hidden"
    >
      <Icono nombre="mas" className="size-4" />
      {children}
    </Link>
  );
}
