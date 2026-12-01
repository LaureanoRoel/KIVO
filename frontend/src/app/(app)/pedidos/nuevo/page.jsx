import { Suspense } from "react";
import PantallaCarga from "@/components/moleculas/PantallaCarga";
import PantallaNuevoPedido from "@/features/pedidos/PantallaNuevoPedido";

export const metadata = { title: "Nuevo pedido" };

// Suspense: PantallaNuevoPedido lee la URL (?cliente=... desde la ficha del cliente) con useSearchParams (guía de Next 16).
export default function NuevoPedidoPage() {
  return (
    <Suspense fallback={<PantallaCarga mensaje="Preparando el formulario…" />}>
      <PantallaNuevoPedido />
    </Suspense>
  );
}
