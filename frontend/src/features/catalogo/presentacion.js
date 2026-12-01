// Cómo se muestra un producto en Mi catálogo y en "Elegir del catálogo" (diseños de Yamila, 2026-11-23).
import { esCritico } from "@/services/catalogo";
import { formatearMoneda, pluralizar } from "@/lib/formato";

// "Remera Básica" → "remera basica" (para buscar sin importar tildes ni mayúsculas).
export const normalizar = (texto) => texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Se hace a pedido (trackStock = false en backend): no lleva stock.
export const esAPedido = (producto) => producto.variantes.every((v) => v.controlaStock === false);

// Se puede sumar a un pedido: activo y con stock (o a pedido). "Los inactivos y sin stock no se pueden agregar."
export const esSeleccionable = (producto) => producto.activo && producto.estadoStock !== "sin_stock";

// Filtros del diseño. Disponibles, Sin stock e Inactivos no se pisan: entre los tres suman Todos.
// "Stock bajo" (las alertas en rojo) es el filtro al que llevan el Inicio y la campana (?filtro=stock_bajo): su
// botón aparece solo si hay productos así o si se llegó por ese link.
export const FILTROS_CATALOGO = {
  todos: { etiqueta: "Todos", cumple: () => true },
  disponibles: { etiqueta: "Disponibles", cumple: esSeleccionable },
  sin_stock: { etiqueta: "Sin stock", cumple: (p) => p.activo && p.estadoStock === "sin_stock" },
  inactivos: { etiqueta: "Inactivos", cumple: (p) => !p.activo },
  stock_bajo: { etiqueta: "Stock bajo", cumple: (p) => esCritico(p.estadoStock), soloSiHay: true },
};

// Busca en el nombre, en las variantes y en el código (SKU): "Buscar producto, prenda o código".
export function coincideBusqueda(producto, busqueda) {
  const texto = normalizar(busqueda.trim());
  if (!texto) return true;
  return (
    normalizar(producto.nombre).includes(texto) ||
    producto.variantes.some((v) => normalizar(v.nombreVariante).includes(texto) || (v.sku && normalizar(v.sku).includes(texto)))
  );
}

// Un precio si todas las variantes valen lo mismo; si no, "desde" el más barato.
export function precioDe(producto) {
  const distintos = new Set(producto.variantes.map((v) => v.precio)).size > 1;
  return distintos ? `desde ${formatearMoneda(producto.precioDesde)}` : formatearMoneda(producto.precioDesde);
}

// Pastilla de stock: en verde con las unidades, como en el diseño, y el semáforo del contrato cuando toca reponer
// (amarillo: cerca del mínimo; rojo: en el mínimo o sin stock). El texto dice lo mismo que el color.
export function stockDe(producto) {
  const unidades = producto.stockTotal;
  if (esAPedido(producto)) return { tono: "neutro", texto: "A pedido" };
  if (producto.estadoStock === "sin_stock") return { tono: "error", icono: "prohibido", texto: "Sin stock" };
  if (producto.estadoStock === "stock_bajo") return { tono: "error", icono: "alerta", texto: `Stock bajo · ${unidades}` };
  if (producto.estadoStock === "por_reponer") return { tono: "alerta", icono: "reloj", texto: `Cerca del mínimo · ${unidades}` };
  return { tono: "exito", texto: pluralizar(unidades, "disponible") };
}
