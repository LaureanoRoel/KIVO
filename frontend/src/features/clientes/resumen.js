// Cuentas de la pantalla de Clientes, a partir de los clientes guardados (GET /api/clients) y de sus pedidos.
// Son funciones puras: la pantalla trae los datos una vez y recalcula al buscar, filtrar u ordenar.

const EN_CURSO = ["recibido", "en_preparacion", "listo"];
const sumar = (pedidos) => pedidos.reduce((total, p) => total + p.total, 0);

// Una fila por cliente con lo que hizo: pedidos (sin contar los cancelados), en curso, cuánto compró, cuánto debe
// (pedidos con el cobro pendiente) y cuándo fue el último.
export function resumirClientes(clientes, pedidos) {
  return clientes.map((cliente) => {
    const suyos = pedidos.filter((p) => p.clienteId === cliente.id && p.estado !== "cancelado");
    const sinCobrar = suyos.filter((p) => p.estadoCobro !== "pagado");
    return {
      cliente,
      pedidos: suyos.length,
      enCurso: suyos.filter((p) => EN_CURSO.includes(p.estado)).length,
      comprado: sumar(suyos),
      debe: sumar(sinCobrar),
      ultimo: suyos.map((p) => p.createdAt).sort().at(-1) ?? null,
    };
  });
}

// Los pedidos de un cliente para su ficha, del más nuevo al más viejo (los cancelados también, con su estado).
export const pedidosDe = (clienteId, pedidos) =>
  pedidos.filter((p) => p.clienteId === clienteId).sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));

const porNombre = (a, b) => a.cliente.nombre.localeCompare(b.cliente.nombre, "es");

export const ORDENES_CLIENTES = {
  recientes: { etiqueta: "Última compra", comparar: (a, b) => (b.ultimo ?? "").localeCompare(a.ultimo ?? "") || porNombre(a, b) },
  pedidos: { etiqueta: "Más pedidos", comparar: (a, b) => b.pedidos - a.pedidos || b.comprado - a.comprado || porNombre(a, b) },
  deuda: { etiqueta: "Deben más", comparar: (a, b) => b.debe - a.debe || porNombre(a, b) },
  nombre: { etiqueta: "Nombre (A-Z)", comparar: porNombre },
};

// Filtros del nuevo diseño. WhatsApp e Instagram llegan cuando backend guarde el Instagram del cliente (#208).
export const FILTROS_CLIENTES = {
  todos: { etiqueta: "Todos", cumple: () => true },
  con_pedidos: { etiqueta: "Con pedidos", cumple: (fila) => fila.pedidos > 0 },
  saldo: { etiqueta: "Saldo pendiente", cumple: (fila) => fila.debe > 0 },
};

export const DIRECCIONES = {
  todas: { etiqueta: "Dirección: todas", cumple: () => true },
  con: { etiqueta: "Con dirección", cumple: (fila) => Boolean(fila.cliente.direccion?.trim()) },
  sin: { etiqueta: "Sin dirección", cumple: (fila) => !fila.cliente.direccion?.trim() },
};
