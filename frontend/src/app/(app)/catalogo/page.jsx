import { Suspense } from "react";
import PantallaCarga from "@/components/moleculas/PantallaCarga";
import ListadoCatalogo from "@/features/catalogo/ListadoCatalogo";

export const metadata = { title: "Catálogo" };

// Suspense: ListadoCatalogo lee la URL (?filtro=...) con useSearchParams (guía de Next 16).
export default function CatalogoPage() {
  return (
    <Suspense fallback={<PantallaCarga mensaje="Cargando tu catálogo…" />}>
      <ListadoCatalogo />
    </Suspense>
  );
}
