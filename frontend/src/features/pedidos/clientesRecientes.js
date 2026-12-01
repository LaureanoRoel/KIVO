// Clientes recientes del buscador de Pedidos: salen de los pedidos que ya están cargados en el tablero (no hace
// falta pedir nada más) y se ordenan por los que más elegiste en ese desplegable y, después, por el último pedido.
// Lo que elegiste se guarda en este navegador (localStorage), por emprendimiento: es una comodidad de cada persona,
// no un dato del negocio. Si el navegador no deja guardar, el desplegable funciona igual, solo sin ese orden.

const clave = (emprendimientoId) => `innovalab:clientes-elegidos:${emprendimientoId}`;

export function leerElegidos(emprendimientoId) {
  try {
    return JSON.parse(localStorage.getItem(clave(emprendimientoId))) ?? {};
  } catch {
    return {};
  }
}

export function anotarElegido(emprendimientoId, claveCliente) {
  try {
    const elegidos = leerElegidos(emprendimientoId);
    elegidos[claveCliente] = { clics: (elegidos[claveCliente]?.clics ?? 0) + 1, ultimo: Date.now() };
    localStorage.setItem(clave(emprendimientoId), JSON.stringify(elegidos));
  } catch {
    // Sin localStorage: no pasa nada, solo no se recuerda.
  }
}

// Clientes que aparecen en los pedidos: uno por cliente guardado (o por nombre, en pedidos viejos sin cliente
// guardado), con cuántos pedidos tiene y la fecha del último.
export function clientesDePedidos(pedidos) {
  const porCliente = new Map();
  for (const pedido of pedidos) {
    if (!pedido.cliente?.nombre) continue;
    const id = pedido.clienteId ?? `nombre:${pedido.cliente.nombre}`;
    const previo = porCliente.get(id);
    porCliente.set(id, {
      clave: id,
      nombre: pedido.cliente.nombre,
      telefono: pedido.cliente.telefono ?? "",
      pedidos: (previo?.pedidos ?? 0) + 1,
      ultimo: previo && previo.ultimo > pedido.createdAt ? previo.ultimo : pedido.createdAt,
    });
  }
  return [...porCliente.values()];
}

// Primero los más elegidos en el buscador (y entre ellos, el último elegido); después, el último pedido.
export function ordenarRecientes(clientes, elegidos) {
  return [...clientes].sort((a, b) => {
    const ea = elegidos[a.clave] ?? { clics: 0, ultimo: 0 };
    const eb = elegidos[b.clave] ?? { clics: 0, ultimo: 0 };
    return eb.clics - ea.clics || eb.ultimo - ea.ultimo || b.ultimo.localeCompare(a.ultimo);
  });
}
