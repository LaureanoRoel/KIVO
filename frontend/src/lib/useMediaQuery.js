import { useSyncExternalStore } from "react";

// true si la pantalla cumple la media query (ej. "(min-width: 64rem)" = breakpoint lg de Tailwind).
// useSyncExternalStore: la forma de React para "suscribirse" a algo que vive fuera de React.
export function useMediaQuery(consulta) {
  return useSyncExternalStore(
    (avisar) => {
      const lista = window.matchMedia(consulta);
      lista.addEventListener("change", avisar);
      return () => lista.removeEventListener("change", avisar);
    },
    () => window.matchMedia(consulta).matches,
    () => false, // en el servidor no hay pantalla: se asume mobile (mobile-first)
  );
}
