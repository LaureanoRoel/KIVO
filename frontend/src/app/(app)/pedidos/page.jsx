import { Suspense } from "react";
import PantallaCarga from "@/components/moleculas/PantallaCarga";
import TableroPedidos from "@/features/pedidos/TableroPedidos";

export const metadata = { title: "Pedidos" };

// Suspense: TableroPedidos lee la URL (?pedido=...) con useSearchParams (guía de Next 16).
export default function PedidosPage() {
  return (
    <Suspense fallback={<PantallaCarga mensaje="Buscando tus pedidos…" />}>
      <TableroPedidos />
    </Suspense>
  );
}
