import Insignia from "@/components/atomos/Insignia";

// Estado de stock con las pastillas del UI Kit (#125): sin stock y stock bajo en rojo, en stock en gris.
// La usan la fila del catálogo, el Inicio (#132) y Reportes (#133).
// estado: "sin_stock" | "stock_bajo" | "por_reponer" | "disponible" (estadoDeStock en services/catalogo-comun.js).
// aPedido: se hace a pedido y no lleva stock. mostrarUnidades: suma "· N u." también cuando hay stock.
export default function InsigniaStock({ estado, unidades, aPedido = false, mostrarUnidades = false }) {
  if (aPedido) return <Insignia>A pedido</Insignia>;
  if (estado === "sin_stock") {
    return (
      <Insignia tono="error" icono="prohibido">
        Sin stock
      </Insignia>
    );
  }
  if (estado === "stock_bajo") {
    return (
      <Insignia tono="error" icono="catalogo">
        Stock bajo · {unidades} u.
      </Insignia>
    );
  }
  // Amarillo del semáforo del contrato: todavía no es alerta, pero conviene reponer pronto.
  if (estado === "por_reponer") {
    return (
      <Insignia tono="alerta" icono="reloj">
        Cerca del mínimo · {unidades} u.
      </Insignia>
    );
  }
  return (
    <Insignia icono="check">
      En stock{mostrarUnidades && ` · ${unidades} u.`}
    </Insignia>
  );
}
