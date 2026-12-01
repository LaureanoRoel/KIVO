// Notificaciones SIMULADAS: se arman con los datos que ya existen (pedidos nuevos y stock bajo).
// Con backend, esto sería un GET /notificaciones del emprendimiento activo.
import { esCritico, estadoDeStock, obtenerProductos } from "@/services/catalogo";
import { obtenerPedidos } from "@/services/pedidos";
import { formatearMoneda } from "@/lib/formato";

const ORIGENES = { manual: "Carga manual", whatsapp: "WhatsApp", instagram: "Instagram" };
const claveVistas = (emprendimientoId) => `innovalab:notificaciones-vistas:${emprendimientoId}`;

function leerVistas(emprendimientoId) {
  try {
    return JSON.parse(localStorage.getItem(claveVistas(emprendimientoId))) ?? [];
  } catch {
    return [];
  }
}

// Devuelve [{ id, tipo, titulo, detalle, fecha, href, vista }], primero los pedidos más nuevos.
export async function obtenerNotificaciones(emprendimientoId) {
  const [pedidos, productos] = await Promise.all([
    obtenerPedidos(emprendimientoId),
    obtenerProductos(emprendimientoId),
  ]);
  const vistas = new Set(leerVistas(emprendimientoId));

  const pedidosNuevos = pedidos
    .filter((pedido) => pedido.estado === "recibido")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((pedido) => {
      const cliente = pedido.cliente?.nombre ?? "Cliente sin nombre";
      return {
        id: `pedido-${pedido.id}`,
        tipo: "pedido_nuevo",
        titulo: `Nuevo pedido #${pedido.numero}`,
        detalle: `${cliente} · ${ORIGENES[pedido.origen]} · ${formatearMoneda(pedido.total)}`,
        fecha: pedido.createdAt,
        href: `/pedidos?pedido=${pedido.id}`,
      };
    });

  const stock = productos
    .filter((producto) => producto.activo)
    .flatMap((producto) =>
      producto.variantes.map((variante) => ({ producto, variante, estado: estadoDeStock(variante.stockDisponible, variante.stockMinimo, variante.controlaStock) })),
    )
    // Solo el rojo: el contrato pide no sumar avisos por "cerca del mínimo" (se ve en pantalla, no notifica).
    .filter(({ estado }) => esCritico(estado))
    .sort((a, b) => a.variante.stockDisponible - b.variante.stockDisponible)
    .map(({ producto, variante, estado }) => {
      const nombre = producto.tieneVariantes ? `${producto.nombre} · ${variante.nombreVariante}` : producto.nombre;
      return {
        // El id incluye el stock: si vuelve a bajar, es un aviso nuevo.
        id: `stock-${variante.id}-${variante.stockDisponible}`,
        tipo: estado,
        titulo: estado === "sin_stock" ? `Sin stock: ${nombre}` : `Stock bajo: ${nombre}`,
        detalle:
          estado === "sin_stock"
            ? `No quedan unidades (mínimo ${variante.stockMinimo}).`
            : `Quedan ${variante.stockDisponible} (mínimo ${variante.stockMinimo}).`,
        fecha: null,
        href: `/catalogo/${producto.id}`,
      };
    });

  return [...pedidosNuevos, ...stock].map((n) => ({ ...n, vista: vistas.has(n.id) }));
}

export async function marcarComoVistas(emprendimientoId, ids) {
  const vistas = new Set([...leerVistas(emprendimientoId), ...ids]);
  localStorage.setItem(claveVistas(emprendimientoId), JSON.stringify([...vistas]));
}
