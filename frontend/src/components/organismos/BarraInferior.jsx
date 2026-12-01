import Link from "next/link";
import Icono from "@/components/atomos/Icono";

// Navegación mobile (#20, UI Kit #125): fija abajo, se oculta desde lg (ahí manda la BarraLateral).
// La sección activa lleva el ícono dentro de una píldora rosa (acento, con el ícono oscuro) y la etiqueta en negrita.
// items: [{ href, etiqueta, icono }]
export default function BarraInferior({ items, rutaActual }) {
  return (
    <nav
      aria-label="Navegación principal"
      data-recorrido="menu"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-borde bg-superficie px-2 pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="grid grid-cols-4">
        {items.map((item) => {
          const activo = rutaActual.startsWith(item.href);
          return (
            <li key={item.href} className="flex justify-center py-2">
              <Link
                href={item.href}
                aria-current={activo ? "page" : undefined}
                className="flex min-h-tactil w-full max-w-24 flex-col items-center justify-center gap-1 rounded-control text-xs focus-visible:outline-2 focus-visible:outline-primario"
              >
                <span className={`flex h-7 w-12 items-center justify-center rounded-full ${activo ? "bg-acento text-texto" : "text-texto-suave"}`}>
                  <Icono nombre={item.icono} className="size-5" />
                </span>
                <span className={activo ? "font-semibold text-texto" : "text-texto-suave"}>{item.etiqueta}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
