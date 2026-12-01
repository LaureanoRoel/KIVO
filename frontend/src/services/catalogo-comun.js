// Reglas del catálogo que comparten el modo de prueba (catalogo-mock.js) y el real (catalogo-api.js).
// Como en la base de backend, el precio y el stock viven en las VARIANTES: un producto sin variantes
// tiene una sola, llamada "Universal".

export const VARIANTE_UNICA = "Universal";

// Topes de validación de backend (docs/contratos.md, sección 3): los formularios muestran los mismos límites.
// unidades: stock, stock mínimo, ajuste de stock y cantidad por ítem de un pedido. precio: por variante.
export const TOPES = { unidades: 100_000, precio: 10_000_000 };

// Foto del producto (docs/contratos.md, fila 7): el bucket product-images acepta JPG, PNG y WebP de hasta 5 MB
// (migración 0013). El formulario avisa antes de subir y achica sola una foto más pesada.
export const IMAGEN_PRODUCTO = { tipos: ["image/jpeg", "image/png", "image/webp"], pesoMaximo: 5 * 1024 * 1024 };

// null si la foto se puede subir; si no, el mensaje para la persona.
export function errorDeImagen(archivo) {
  if (!archivo || !IMAGEN_PRODUCTO.tipos.includes(archivo.type)) return "Usá una foto JPG, PNG o WebP.";
  if (archivo.size > IMAGEN_PRODUCTO.pesoMaximo) return "La foto pesa más de 5 MB. Probá con otra más liviana.";
  return null;
}

// Error de la foto con la misma forma que un 400 de backend (details.imageUrl): el formulario lo muestra debajo
// de la foto, igual que si lo rechazara backend (#166).
export const errorDeFoto = (mensaje) => Object.assign(new Error(mensaje), { name: "ErrorDeFoto", estado: 400, detalle: { imageUrl: [mensaje] } });

// Movimientos de stock (mismos tipos que stockHistory de backend + "stock_inicial" del modo de prueba).
export const TIPOS_MOVIMIENTO = {
  stock_inicial: "Stock inicial",
  reposicion: "Reposición",
  produccion: "Producción",
  ajuste_manual: "Ajuste manual",
  venta: "Venta",
  "pérdida": "Pérdida",
  "devolución": "Devolución",
};

// Motivos del ajuste de stock (#93; lista del MVP y de stockHistory de backend).
// sentido: "entrada" suma, "salida" resta, "ajuste" deja el número que se contó.
// tipo: cómo queda en el historial (clave de TIPOS_MOVIMIENTO).
export const MOTIVOS_AJUSTE = {
  reposicion: { etiqueta: "Reposición", ayuda: "Te llegó mercadería: sumá lo que entró.", sentido: "entrada", tipo: "reposicion" },
  produccion: { etiqueta: "Producción", ayuda: "Hiciste más unidades: sumá las nuevas.", sentido: "entrada", tipo: "produccion" },
  devolucion: { etiqueta: "Devolución", ayuda: "Un cliente devolvió unidades: sumalas.", sentido: "entrada", tipo: "devolución" },
  perdida: { etiqueta: "Pérdida", ayuda: "Se rompió, venció o se perdió: restá lo que salió.", sentido: "salida", tipo: "pérdida" },
  ajuste: { etiqueta: "Ajuste", ayuda: "Contaste y el número real es otro: escribí cuántas hay.", sentido: "ajuste", tipo: "ajuste_manual" },
};

// null si el movimiento vale; si no, el mensaje para mostrar. Sin stockActual no revisa que alcance
// (en modo real lo revisa backend).
export function validarAjuste({ cantidad, motivo, stockActual, controlaStock = true }) {
  const datos = MOTIVOS_AJUSTE[motivo];
  if (!datos) return "Elegí qué pasó con el stock.";
  if (!Number.isInteger(cantidad) || cantidad === 0) return "La cantidad tiene que ser un número entero distinto de 0.";
  if (datos.sentido === "entrada" && cantidad < 0) return `${datos.etiqueta} suma unidades: usá un número positivo.`;
  if (datos.sentido === "salida" && cantidad > 0) return "Una pérdida resta unidades.";
  if (controlaStock && stockActual !== undefined && stockActual + cantidad < 0) return `No alcanza: hay ${stockActual} unidades.`;
  return null;
}

// Semáforo de stock acordado en el contrato (docs/contratos.md, "Estado de stock", regla de la vista
// view_kpi_reorder_alerts de Data, igual para Front, Data y Backend):
// rojo: "sin_stock" (0) o "stock_bajo" (en o bajo el mínimo, la "alarma"; el mismo criterio que lowStockAlert);
// amarillo: "por_reponer" (por encima del mínimo, pero hasta el mínimo + 20 %, redondeado hacia arriba);
// verde: "disponible". controlaStock = false: variante "a pedido" (trackStock de backend), nunca avisa ni se agota.
export function estadoDeStock(stock, minimo, controlaStock = true) {
  if (!controlaStock) return "disponible";
  if (stock <= 0) return "sin_stock";
  if (stock <= minimo) return "stock_bajo";
  if (stock <= Math.ceil(minimo * 1.2)) return "por_reponer";
  return "disponible";
}

// Los estados en rojo: son las alertas (Inicio, Reportes, campana y el filtro "Stock bajo" del catálogo).
// El amarillo es preventivo: se ve en la pastilla, pero no suma alertas ni notificaciones.
export const ESTADOS_CRITICOS = ["sin_stock", "stock_bajo"];
export const esCritico = (estado) => ESTADOS_CRITICOS.includes(estado);

// Producto + sus variantes + los valores calculados (#34): el stock total es la suma de variantes.
export function completarProducto(producto, variantes) {
  const controladas = variantes.filter((v) => v.controlaStock !== false);
  const stockTotal = controladas.reduce((suma, v) => suma + v.stockDisponible, 0);
  const estados = controladas.map((v) => estadoDeStock(v.stockDisponible, v.stockMinimo));
  let estadoStock = "disponible";
  if (controladas.length && stockTotal <= 0) estadoStock = "sin_stock"; // sin stock solo si TODAS están en 0
  else if (estados.some(esCritico)) estadoStock = "stock_bajo"; // la peor variante
  else if (estados.includes("por_reponer")) estadoStock = "por_reponer";
  return {
    ...producto,
    variantes,
    stockTotal,
    precioDesde: variantes.length ? Math.min(...variantes.map((v) => v.precio)) : 0,
    estadoStock,
  };
}

// datos del formulario: { nombre, descripcion, tieneVariantes, variantes: [{ id?, nombreVariante, precio, stockDisponible, stockMinimo }] }
// Sin variantes llega una sola, que se guarda como "Universal".
export function normalizarVariantes(datos) {
  if (datos.tieneVariantes) return datos.variantes;
  return [{ ...datos.variantes[0], nombreVariante: VARIANTE_UNICA }];
}

export class StockInsuficiente extends Error {
  constructor({ varianteId, producto, variante, disponible, necesita }) {
    const nombre = variante ? `${producto} · ${variante}` : producto;
    super(`Stock insuficiente. Te quedan ${disponible} unidades de ${nombre}.`); // texto de #6
    this.name = "StockInsuficiente";
    this.detalle = { varianteId, producto, variante, disponible, necesita };
  }
}
