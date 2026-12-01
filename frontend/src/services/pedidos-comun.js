// Reglas de pedidos que comparten el modo de prueba (pedidos-mock.js) y el real (pedidos-api.js).
// docs/decisiones.md §1 a §3.

export const ESTADOS_ACTIVOS = ["recibido", "en_preparacion", "listo"];

// Flujo lineal (§1). Cancelar es aparte: se puede desde cualquier estado anterior a Entregado.
export const SIGUIENTE_ESTADO = { recibido: "en_preparacion", en_preparacion: "listo", listo: "entregado" };

// Lo que le falta a un pedido para poder prepararlo (#72). Hoy: la dirección si es con envío.
export function datosFaltantes(pedido) {
  const faltan = [];
  if (pedido.modalidadEntrega === "envio" && !pedido.direccion?.trim()) faltan.push("direccion");
  return faltan;
}
