// Pedidos REALES contra la API de backend (/api/orders). Mismas funciones y misma forma de datos que
// pedidos-mock.js; services/pedidos.js elige cuál usar. Endpoints: documentacion.md (raíz del repo).
import { api } from "@/services/api";
import { variantesPorId } from "@/services/catalogo-api";
import { StockInsuficiente } from "@/services/catalogo-comun";
import { aAlertasStock, aBodyEntrega, aPedido, COBRO_A_API, ESTADO_DESDE_API, ORIGEN_A_API } from "@/services/mapeos";
import { datosFaltantes, ESTADOS_ACTIVOS } from "@/services/pedidos-comun";

// El pedido del back + los nombres de productos/variantes (GET /orders no los trae) + lo que le falta.
function armar(orden, variantes) {
  const pedido = aPedido(orden, variantes);
  return { ...pedido, faltantes: datosFaltantes(pedido) };
}

export async function obtenerPedidos(emprendimientoId) {
  const [ordenes, variantes] = await Promise.all([api.get("/orders", { emprendimientoId }), variantesPorId(emprendimientoId)]);
  return ordenes.map((orden) => armar(orden, variantes));
}

// Cuántos pedidos en curso tiene un emprendimiento (selector de emprendimientos: "2 pedidos"). Solo cuenta
// estados, así que no hace falta el catálogo: es un solo GET /orders.
export async function contarPedidosEnCurso(emprendimientoId) {
  const ordenes = await api.get("/orders", { emprendimientoId });
  return ordenes.filter((orden) => ESTADOS_ACTIVOS.includes(ESTADO_DESDE_API[orden.status])).length;
}

async function obtenerPedido(emprendimientoId, pedidoId) {
  const [orden, variantes] = await Promise.all([api.get(`/orders/${pedidoId}`, { emprendimientoId }), variantesPorId(emprendimientoId)]);
  return armar(orden, variantes);
}

// Alta manual (#56). Nace en "Recibido" y NO descuenta stock (eso pasa al confirmar).
export async function crearPedido(emprendimientoId, datos) {
  const opciones = { emprendimientoId };
  const creado = await api.post(
    "/orders",
    {
      clientId: datos.clienteId || null, // sin cliente: null (backend no acepta "")
      origin: ORIGEN_A_API[datos.origen] ?? "WEB",
      items: datos.items.map((i) => ({ productVariantId: i.varianteId, quantity: i.cantidad })),
      // Modalidad, fecha prevista, dirección y observaciones (deliveryMode, expectedDate, address, notes).
      ...aBodyEntrega(datos),
    },
    opciones,
  );
  if (datos.estadoCobro === "pagado") await api.patch(`/orders/${creado.id}/payment`, { purchaseStatus: "PAID" }, opciones);
  return obtenerPedido(emprendimientoId, creado.id);
}

// "Pasar a preparación" (PATCH /confirm): backend descuenta el stock.
// Antes revisamos el stock con el catálogo: hoy el back responde un error genérico si no alcanza,
// y así mostramos el aviso de #6 ("Te quedan X unidades de Y").
// "Te quedan X unidades de Y" (#6) si a algún ítem no le alcanza el stock.
function revisarStock(pedido) {
  const faltante = pedido.items.find((i) => i.controlaStock && i.cantidad > i.stockDisponible);
  if (faltante) {
    throw new StockInsuficiente({
      varianteId: faltante.varianteId,
      producto: faltante.producto,
      variante: faltante.variante,
      disponible: faltante.stockDisponible,
      necesita: faltante.cantidad,
    });
  }
}

// Confirmar falló: si fue por stock, se explica con el mismo aviso. Primero lo que diga backend (409 con
// shortages, contrato fila 9); si no lo trae (hoy todavía llega 500), se revisa otra vez con los datos de recién.
// Si no era por stock, sigue el error original (por ejemplo, el 409 de un pedido que ya no está en Recibido).
async function explicarFalta(emprendimientoId, pedidoId, error) {
  const fresco = await obtenerPedido(emprendimientoId, pedidoId).catch(() => null);
  const faltantes = error.cuerpo?.shortages;
  if (Array.isArray(faltantes) && faltantes.length) {
    const { variantId, requested, available } = faltantes[0];
    const item = fresco?.items.find((i) => i.varianteId === variantId);
    throw new StockInsuficiente({
      varianteId: variantId,
      producto: item?.producto ?? "un producto",
      variante: item?.variante ?? null,
      disponible: available,
      necesita: requested,
    });
  }
  if (fresco?.estado === "recibido") revisarStock(fresco);
}

// Nombre del producto (y la variante) de cada alerta de stock bajo, tomado de los ítems del pedido.
const conNombres = (alertas, pedido) =>
  alertas.map((alerta) => {
    const item = pedido.items.find((i) => i.varianteId === alerta.varianteId);
    return item ? { ...alerta, nombre: item.variante ? `${item.producto} · ${item.variante}` : item.producto } : alerta;
  });

// Pasar a preparación: backend descuenta el stock en una transacción (confirmar_pedido). Antes se revisa el
// stock con datos frescos para avisar sin llamar a la API. Devuelve el pedido con alertasStock: las variantes que
// quedaron en o bajo su mínimo (lowStockAlert, fila 17), para avisarlo enseguida.
export async function confirmarPedido(emprendimientoId, pedidoId) {
  const pedido = await obtenerPedido(emprendimientoId, pedidoId);
  if (pedido.estado !== "recibido") throw new Error("Este pedido ya estaba confirmado.");
  if (pedido.faltantes.length) throw new Error("Completá los datos que faltan antes de prepararlo.");
  revisarStock(pedido);
  let respuesta;
  try {
    respuesta = await api.patch(`/orders/${pedidoId}/confirm`, undefined, { emprendimientoId });
  } catch (error) {
    if (error.estado === 409 || error.estado >= 500) await explicarFalta(emprendimientoId, pedidoId, error);
    throw error;
  }
  const confirmado = await obtenerPedido(emprendimientoId, pedidoId);
  return { ...confirmado, alertasStock: conNombres(aAlertasStock(respuesta?.lowStockAlert), confirmado) };
}

// En preparación → Listo → Entregado (PATCH /status, no toca stock).
const ESTADO_SIGUIENTE_EN_API = { en_preparacion: "COMPLETED", listo: "DELIVERED" };

export async function avanzarPedido(emprendimientoId, pedidoId) {
  const pedido = await obtenerPedido(emprendimientoId, pedidoId);
  const siguiente = ESTADO_SIGUIENTE_EN_API[pedido.estado];
  if (!siguiente) throw new Error("Este pedido no se puede avanzar desde acá.");
  await api.patch(`/orders/${pedidoId}/status`, { status: siguiente }, { emprendimientoId });
  return obtenerPedido(emprendimientoId, pedidoId);
}

// Cancelar (PATCH /cancel): si ya se había descontado stock, backend lo devuelve.
export async function cancelarPedido(emprendimientoId, pedidoId) {
  await api.patch(`/orders/${pedidoId}/cancel`, undefined, { emprendimientoId });
  return obtenerPedido(emprendimientoId, pedidoId);
}

// Pagado / Pendiente (PATCH /payment).
export async function cambiarCobro(emprendimientoId, pedidoId, estadoCobro) {
  await api.patch(`/orders/${pedidoId}/payment`, { purchaseStatus: COBRO_A_API[estadoCobro] }, { emprendimientoId });
  return obtenerPedido(emprendimientoId, pedidoId);
}

// Completar datos de entrega de un pedido que entró incompleto (#72), por ejemplo la dirección de un envío.
// PATCH /api/orders/:id no toca ítems, estado, total ni stock.
export async function completarDatos(emprendimientoId, pedidoId, datos) {
  await api.patch(`/orders/${pedidoId}`, aBodyEntrega(datos), { emprendimientoId });
  return obtenerPedido(emprendimientoId, pedidoId);
}
