// Filtros del tablero de pedidos (#116; nuevo diseño: "Todos los canales", "Todos los pagos" y "Todas las
// entregas"). La fecha que cuenta es la PREVISTA de entrega: es la que sirve para organizar el día. El estado ya
// lo separan las columnas (y "Ver entregados y cancelados"); el cliente, el producto o el número se buscan en el
// buscador.
import { ESTADOS_ACTIVOS } from "@/services/pedidos";

const inicioDelDia = (fecha) => new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
const sumarDias = (fecha, dias) => new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + dias);

// ¿La fecha prevista cae entre el inicio de hoy + desde días y el inicio de hoy + hasta días?
const previstaEntre = (desde, hasta) => (pedido, ahora) => {
  if (!pedido.fechaPrevista) return false;
  const fecha = new Date(pedido.fechaPrevista);
  const hoy = inicioDelDia(ahora);
  return fecha >= sumarDias(hoy, desde) && fecha < sumarDias(hoy, hasta);
};

export const FILTROS_FECHA = {
  todas: { etiqueta: "Todas las entregas", cumple: () => true },
  // Ya tendría que haberse entregado y sigue sin terminar.
  atrasados: {
    etiqueta: "Atrasadas",
    cumple: (pedido, ahora) => Boolean(pedido.fechaPrevista) && new Date(pedido.fechaPrevista) < ahora && ESTADOS_ACTIVOS.includes(pedido.estado),
  },
  hoy: { etiqueta: "Para hoy", cumple: previstaEntre(0, 1) },
  manana: { etiqueta: "Para mañana", cumple: previstaEntre(1, 2) },
  semana: { etiqueta: "Próximos 7 días", cumple: previstaEntre(0, 7) },
  sin_fecha: { etiqueta: "Sin fecha", cumple: (pedido) => !pedido.fechaPrevista },
};

export const FILTROS_COBRO = {
  todos: { etiqueta: "Todos los pagos", cumple: () => true },
  pendiente: { etiqueta: "Pago pendiente", cumple: (pedido) => pedido.estadoCobro === "pendiente" },
  pagado: { etiqueta: "Pagados", cumple: (pedido) => pedido.estadoCobro === "pagado" },
};

// Por dónde llegó el pedido (#71). "Local" es la carga manual.
export const FILTROS_CANAL = {
  todos: { etiqueta: "Todos los canales", cumple: () => true },
  whatsapp: { etiqueta: "WhatsApp", cumple: (pedido) => pedido.origen === "whatsapp" },
  instagram: { etiqueta: "Instagram", cumple: (pedido) => pedido.origen === "instagram" },
  manual: { etiqueta: "Local", cumple: (pedido) => pedido.origen === "manual" },
};

export function filtrarPedidos(pedidos, { fecha = "todas", cobro = "todos", canal = "todos" }, ahora = new Date()) {
  return pedidos.filter((p) => FILTROS_FECHA[fecha].cumple(p, ahora) && FILTROS_COBRO[cobro].cumple(p) && FILTROS_CANAL[canal].cumple(p));
}
