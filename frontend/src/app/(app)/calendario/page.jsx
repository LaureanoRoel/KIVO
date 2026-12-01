import { Suspense } from "react";
import PantallaCarga from "@/components/moleculas/PantallaCarga";
import PantallaCalendario from "@/features/calendario/PantallaCalendario";

export const metadata = { title: "Calendario" };

// Suspense: PantallaCalendario lee la URL (?dia=... desde "Tu calendario" del Inicio) con useSearchParams (guía de Next 16).
export default function CalendarioPage() {
  return (
    <Suspense fallback={<PantallaCarga mensaje="Armando tu calendario…" />}>
      <PantallaCalendario />
    </Suspense>
  );
}
