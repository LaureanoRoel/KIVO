// Lo que el front calcula con los datos que devuelve el asistente (results[].data), para las tarjetas de la
// respuesta. Funciones puras: reciben la forma del front (mapeos.js o los datos de prueba).
import { ESTADOS } from "@/features/pedidos/presentacion";
import { listar, pluralizar } from "@/lib/formato";
import { esCritico, estadoDeStock } from "@/services/catalogo-comun";

const ETAPAS = ["recibido", "en_preparacion", "listo", "entregado", "cancelado"];
// Backend devuelve hasta los últimos 50 pedidos.
const TOPE_PEDIDOS = 50;

// Pedidos: cuántos hay en cada etapa, cuánto falta cobrar y qué producto salió más (sin contar los cancelados).
export function resumirPedidos(pedidos) {
  const vigentes = pedidos.filter((p) => p.estado !== "cancelado");
  const sinCobrar = vigentes.filter((p) => p.estadoCobro === "pendiente");
  const unidades = new Map();
  for (const pedido of vigentes) {
    for (const item of pedido.items ?? []) unidades.set(item.producto, (unidades.get(item.producto) ?? 0) + item.cantidad);
  }
  const [masVendido] = [...unidades.entries()].sort((a, b) => b[1] - a[1]);
  return {
    porEtapa: ETAPAS.map((etapa) => ({ etapa, cantidad: pedidos.filter((p) => p.estado === etapa).length })).filter((e) => e.cantidad > 0),
    porCobrar: { cantidad: sinCobrar.length, monto: sinCobrar.reduce((suma, p) => suma + p.total, 0) },
    masVendido: masVendido ? { producto: masVendido[0], unidades: masVendido[1] } : null,
  };
}

// "Encontré 6 pedidos: 1 recibido y 5 entregados."
export function textoPedidos(pedidos, porEtapa) {
  if (pedidos.length === 0) return "No encontré pedidos.";
  const detalle = listar(porEtapa.map(({ etapa, cantidad }) => `${cantidad} ${(cantidad === 1 ? ESTADOS[etapa].etiqueta : ESTADOS[etapa].plural).toLowerCase()}`));
  return `Encontré ${pluralizar(pedidos.length, "pedido")}${pedidos.length >= TOPE_PEDIDOS ? " (los últimos)" : ""}: ${detalle}.`;
}

// "Remera básica (M) × 1 y Taza de cerámica × 2"
export const textoItems = (items = []) => listar(items.map((i) => `${i.producto}${i.variante ? ` (${i.variante})` : ""} × ${i.cantidad}`));

// "Tenés 2 productos activos con 3 variantes. Ojo: 1 variante con stock bajo o sin stock."
export function textoProductos(productos) {
  if (productos.length === 0) return "No tenés productos activos.";
  const variantes = productos.flatMap((p) => p.variantes);
  const criticas = variantes.filter((v) => esCritico(estadoDeStock(v.stockDisponible, v.stockMinimo, v.controlaStock))).length;
  const conVariantes = variantes.length > productos.length ? ` con ${pluralizar(variantes.length, "variante")}` : "";
  const alerta = criticas ? ` Ojo: ${pluralizar(criticas, "variante")} con stock bajo o sin stock.` : "";
  return `Tenés ${pluralizar(productos.length, "producto activo", "productos activos")}${conVariantes}.${alerta}`;
}

export const textoClientes = (clientes) =>
  clientes.length ? `Tenés ${pluralizar(clientes.length, "cliente registrado", "clientes registrados")}.` : "Todavía no tenés clientes registrados.";
