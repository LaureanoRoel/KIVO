import { Suspense } from "react";
import PantallaCarga from "@/components/moleculas/PantallaCarga";
import PantallaBandeja from "@/features/bandeja/PantallaBandeja";

export const metadata = { title: "WhatsApp" };

// Suspense: la Bandeja lee la charla elegida de la URL (?c=…) con useSearchParams (guía de Next 16).
export default function BandejaPage() {
  return (
    <Suspense fallback={<PantallaCarga mensaje="Buscando tus charlas…" />}>
      <PantallaBandeja />
    </Suspense>
  );
}
