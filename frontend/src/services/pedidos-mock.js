// Pedidos SIMULADOS con persistencia (#58): el modo de prueba. Siempre filtra por emprendimiento
// (docs/decisiones.md §6). services/pedidos.js elige entre este archivo y pedidos-api.js.
// Reglas de estados, stock y cobro: docs/decisiones.md §1 a §3. Endpoints: docs/contratos.md.
//
// "Base de datos": los pedidos de src/mocks/ como punto de partida + los cambios hechos desde la app,
// guardados en el localStorage de este navegador.
import { pedidos as pedidosSemilla } from "@/mocks/pedidos";
import { describirVariantes, moverStockPorPedido } from "@/services/catalogo-mock";
import { leerClientes } from "@/services/clientes-mock";
import { datosFaltantes, ESTADOS_ACTIVOS, SIGUIENTE_ESTADO } from "@/services/pedidos-comun";
import { simularRed } from "@/services/red";

const CLAVE = "innovalab:pedidos";

// "Actividad reciente" del pedido: al arrancar de la semilla solo se sabe cuándo se recibió.
function conHistorial(pedido) {
  if (pedido.historial) return pedido;
  const historial = [{ tipo: "estado", estado: "recibido", fecha: pedido.createdAt }];
  if (pedido.estadoCobro === "pagado") historial.push({ tipo: "cobro", estadoCobro: "pagado", fecha: pedido.createdAt });
  return { ...pedido, historial };
}

function leerTodos() {
  try {
    const guardados = JSON.parse(localStorage.getItem(CLAVE));
    if (guardados) return guardados;
  } catch {
    // Sin localStorage o con datos rotos: se arranca de la semilla.
  }
  return pedidosSemilla.map(conHistorial);
}

function guardarTodos(pedidos) {
  localStorage.setItem(CLAVE, JSON.stringify(pedidos));
}

// Pedido listo para mostrar: con el cliente, los nombres de productos/variantes y lo que le falta.
function armarPedido(pedido) {
  const nombres = describirVariantes(pedido.items.map((i) => i.varianteId));
  return {
    ...pedido,
    cliente: leerClientes().find((c) => c.id === pedido.clienteId) ?? null,
    items: pedido.items.map((i) => ({ ...i, ...nombres[i.varianteId], subtotal: i.cantidad * i.precioUnitario })),
    unidades: pedido.items.reduce((suma, i) => suma + i.cantidad, 0),
    faltantes: datosFaltantes(pedido),
  };
}

export async function obtenerPedidos(emprendimientoId) {
  await simularRed();
  return leerTodos()
    .filter((p) => p.emprendimientoId === emprendimientoId)
    .map(armarPedido);
}

// Selector de emprendimientos: cuántos pedidos en curso tiene cada uno ("2 pedidos").
export async function contarPedidosEnCurso(emprendimientoId) {
  await simularRed();
  return leerTodos().filter((p) => p.emprendimientoId === emprendimientoId && ESTADOS_ACTIVOS.includes(p.estado)).length;
}

// Busca el pedido propio, aplica `cambiar` y guarda. `cambiar` recibe el pedido y devuelve el nuevo.
function modificar(emprendimientoId, pedidoId, cambiar) {
  const todos = leerTodos();
  const actual = todos.find((p) => p.id === pedidoId && p.emprendimientoId === emprendimientoId);
  if (!actual) throw new Error("No encontramos ese pedido en tu emprendimiento.");
  const nuevo = cambiar(actual);
  guardarTodos(todos.map((p) => (p.id === pedidoId ? nuevo : p)));
  return armarPedido(nuevo);
}

const evento = (datos) => ({ ...datos, fecha: new Date().toISOString() });
const conEvento = (pedido, datos) => [...(pedido.historial ?? []), evento(datos)];

// "Pasar a preparación" (= confirmar, PATCH /pedidos/:id/confirmar). Descuenta stock o, si no
// alcanza, lanza StockInsuficiente sin cambiar nada (§2).
export async function confirmarPedido(emprendimientoId, pedidoId) {
  await simularRed();
  const confirmado = await modificar(emprendimientoId, pedidoId, (pedido) => {
    if (pedido.estado !== "recibido") throw new Error("Este pedido ya estaba confirmado.");
    if (datosFaltantes(pedido).length) throw new Error("Completá los datos que faltan antes de prepararlo.");
    moverStockPorPedido(emprendimientoId, pedido, "descontar");
    return { ...pedido, estado: "en_preparacion", historial: conEvento(pedido, { tipo: "estado", estado: "en_preparacion" }) };
  });
  return { ...confirmado, alertasStock: alertasDeStock(confirmado) };
}

// Como el lowStockAlert de backend (contrato fila 17): las variantes del pedido que quedaron en o bajo su mínimo.
function alertasDeStock(pedido) {
  const datos = describirVariantes(pedido.items.map((i) => i.varianteId));
  const alertas = new Map();
  for (const { varianteId } of pedido.items) {
    const v = datos[varianteId];
    if (v?.controlaStock && v.stockDisponible <= v.stockMinimo) {
      alertas.set(varianteId, { varianteId, nombre: v.variante ? `${v.producto} · ${v.variante}` : v.producto, stock: v.stockDisponible, stockMinimo: v.stockMinimo });
    }
  }
  return [...alertas.values()];
}

// En preparación → Listo → Entregado (PATCH /pedidos/:id/estado). No toca stock.
export async function avanzarPedido(emprendimientoId, pedidoId) {
  await simularRed();
  return modificar(emprendimientoId, pedidoId, (pedido) => {
    const siguiente = SIGUIENTE_ESTADO[pedido.estado];
    if (!siguiente || pedido.estado === "recibido") throw new Error("Este pedido no se puede avanzar desde acá.");
    return { ...pedido, estado: siguiente, historial: conEvento(pedido, { tipo: "estado", estado: siguiente }) };
  });
}

// Cancelar (PATCH /pedidos/:id/cancelar). Si ya se había descontado stock, se devuelve (§2).
export async function cancelarPedido(emprendimientoId, pedidoId) {
  await simularRed();
  return modificar(emprendimientoId, pedidoId, (pedido) => {
    if (!ESTADOS_ACTIVOS.includes(pedido.estado)) throw new Error("Un pedido entregado o cancelado ya no se puede cancelar.");
    if (pedido.estado !== "recibido") moverStockPorPedido(emprendimientoId, pedido, "restituir");
    return { ...pedido, estado: "cancelado", historial: conEvento(pedido, { tipo: "estado", estado: "cancelado" }) };
  });
}

// Pagado / Pendiente (PATCH /pedidos/:id/cobro). Es paralelo al estado: no bloquea la entrega (§3).
export async function cambiarCobro(emprendimientoId, pedidoId, estadoCobro) {
  await simularRed(150);
  return modificar(emprendimientoId, pedidoId, (pedido) =>
    pedido.estadoCobro === estadoCobro
      ? pedido // sin cambios: no se repite el evento en la actividad
      : { ...pedido, estadoCobro, historial: conEvento(pedido, { tipo: "cobro", estadoCobro }) },
  );
}

// Completar lo que faltaba (#72), por ahora la dirección de entrega.
// Completar o corregir la entrega (#72, #74). datos: cualquiera de modalidadEntrega, fechaPrevista,
// direccion y observaciones (como PATCH /api/orders/:id: lo que no viene queda como estaba).
const CAMPOS_ENTREGA = ["modalidadEntrega", "fechaPrevista", "direccion", "observaciones"];

export async function completarDatos(emprendimientoId, pedidoId, datos) {
  await simularRed();
  const cambios = Object.fromEntries(Object.entries(datos).filter(([campo]) => CAMPOS_ENTREGA.includes(campo)));
  const soloDireccion = Object.keys(cambios).join() === "direccion";
  return modificar(emprendimientoId, pedidoId, (pedido) => ({
    ...pedido,
    ...cambios,
    historial: conEvento(pedido, { tipo: "dato", detalle: soloDireccion ? "Se completó la dirección de entrega" : "Se actualizaron los datos de entrega" }),
  }));
}

// Alta manual (#56, POST /api/pedidos). Nace en "recibido" y NO descuenta stock: eso pasa al
// confirmar (§2). El precio de cada ítem se toma del precio actual de la variante y queda congelado.
// datos: { clienteId, origen, estadoCobro, modalidadEntrega, fechaPrevista, direccion, observaciones,
//          items: [{ varianteId, cantidad }] }
export async function crearPedido(emprendimientoId, datos) {
  await simularRed(400);
  const variantes = describirVariantes(datos.items.map((i) => i.varianteId));
  const items = datos.items.map(({ varianteId, cantidad }) => {
    const variante = variantes[varianteId];
    if (variante.emprendimientoId !== emprendimientoId) throw new Error("Uno de los productos no es de tu catálogo.");
    if (!variante.activo) throw new Error(`“${variante.producto}” está pausado. Activalo para poder venderlo.`);
    return { varianteId, cantidad, precioUnitario: variante.precio };
  });

  const todos = leerTodos();
  const numero = Math.max(1000, ...todos.filter((p) => p.emprendimientoId === emprendimientoId).map((p) => p.numero)) + 1;
  const ahora = new Date().toISOString();
  const pedido = {
    id: `ped-${crypto.randomUUID()}`,
    numero,
    emprendimientoId,
    clienteId: datos.clienteId ?? null,
    estado: "recibido",
    origen: datos.origen,
    estadoCobro: datos.estadoCobro,
    modalidadEntrega: datos.modalidadEntrega,
    fechaPrevista: datos.fechaPrevista,
    direccion: datos.direccion || null,
    observaciones: datos.observaciones,
    items,
    total: items.reduce((suma, i) => suma + i.cantidad * i.precioUnitario, 0),
    createdAt: ahora,
    historial: [
      { tipo: "estado", estado: "recibido", fecha: ahora },
      ...(datos.estadoCobro === "pagado" ? [{ tipo: "cobro", estadoCobro: "pagado", fecha: ahora }] : []),
    ],
  };
  guardarTodos([...todos, pedido]);
  return armarPedido(pedido);
}
