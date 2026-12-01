// Números del Inicio (#132) y de Reportes (#133), calculados en el front con los pedidos y el catálogo.
// Son funciones puras (no le piden nada a la API): la pantalla trae pedidos y productos una vez y recalcula al
// instante cuando algo cambia (un pedido que avanza, un ajuste de stock). Si backend suma consultas de métricas
// (#137-#139; ya hay vistas de KPIs en la base), estos números pueden venir del servidor con esta misma forma.
import { esCritico, estadoDeStock } from "@/services/catalogo";
import { ESTADOS_ACTIVOS } from "@/services/pedidos";

// comparacion: la pastilla de "Ventas totales". Es pareja (ver rangos): hoy se compara con ayer hasta esta hora.
export const PERIODOS = {
  hoy: { etiqueta: "Hoy", comparacion: "respecto de ayer" },
  semana: { etiqueta: "Esta semana", comparacion: "respecto de la semana pasada" },
  mes: { etiqueta: "Este mes", comparacion: "respecto del mes pasado" },
};

const sumarDias = (fecha, dias) => new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + dias);
// Lunes de la semana de una fecha, a medianoche (getDay(): 0 = domingo, 1 = lunes…).
const lunesDe = (fecha) => sumarDias(new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()), -((fecha.getDay() + 6) % 7));

// Cuándo empieza el período (medianoche de hoy, el lunes de esta semana o el 1.° del mes) y el anterior.
function inicios(periodo, ahora) {
  const [anio, mes, dia] = [ahora.getFullYear(), ahora.getMonth(), ahora.getDate()];
  if (periodo === "hoy") return { inicio: new Date(anio, mes, dia), inicioAnterior: new Date(anio, mes, dia - 1) };
  if (periodo === "semana") {
    const lunes = dia - ((ahora.getDay() + 6) % 7); // getDay(): 0 = domingo, 1 = lunes…
    return { inicio: new Date(anio, mes, lunes), inicioAnterior: new Date(anio, mes, lunes - 7) };
  }
  return { inicio: new Date(anio, mes, 1), inicioAnterior: new Date(anio, mes - 1, 1) };
}

// [desde, hasta) en milisegundos. El período actual llega hasta el final de hoy. El anterior dura lo mismo que lo
// que va del actual (ayer hasta esta hora, la semana pasada hasta este día y hora…), así la comparación es pareja:
// a las 10 de la mañana no se compara contra el día entero de ayer.
export function rangos(periodo, ahora = new Date()) {
  const { inicio, inicioAnterior } = inicios(periodo, ahora);
  const finDeHoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 1).getTime();
  const transcurrido = ahora.getTime() - inicio.getTime();
  return {
    actual: [inicio.getTime(), finDeHoy],
    anterior: [inicioAnterior.getTime(), Math.min(inicioAnterior.getTime() + transcurrido, inicio.getTime())],
  };
}

const entre = ([desde, hasta]) => (pedido) => {
  const fecha = new Date(pedido.createdAt).getTime();
  return fecha >= desde && fecha < hasta;
};

const sumar = (pedidos) => pedidos.reduce((total, p) => total + p.total, 0);
const contar = (lista, campo, valor) => lista.filter((x) => x[campo] === valor).length;

// null cuando no hay con qué comparar (sin ventas en el período anterior).
const variacion = (actual, anterior) => (anterior ? Math.round(((actual - anterior) / anterior) * 100) : null);

// Qué cuenta como venta (#130; propuesta de backend en docs/contratos.md, adoptada por el front el 2026-11-21):
// un pedido confirmado (En preparación, Listo o Entregado), porque recién ahí se descuenta el stock. "Recibido"
// todavía no es venta: puede cancelarse sin haber movido nada. Lo cobrado se mide aparte, con el estado de cobro.
// Antes se contaba todo lo no cancelado, incluido Recibido. Para volver atrás alcanza con cambiar esta lista.
export const ESTADOS_DE_VENTA = ["en_preparacion", "listo", "entregado"];
const vendidos = (pedidos) => pedidos.filter((p) => ESTADOS_DE_VENTA.includes(p.estado));
const noCancelados = (pedidos) => pedidos.filter((p) => p.estado !== "cancelado");

// Variantes de productos activos sin stock o en su stock mínimo (el rojo del semáforo), de menor a mayor stock.
export function variantesCriticas(productos) {
  return productos
    .filter((producto) => producto.activo)
    .flatMap((producto) =>
      producto.variantes.map((variante) => ({
        varianteId: variante.id,
        productoId: producto.id,
        producto: producto.nombre,
        variante: producto.tieneVariantes ? variante.nombreVariante : null,
        stock: variante.stockDisponible,
        stockMinimo: variante.stockMinimo,
        estado: estadoDeStock(variante.stockDisponible, variante.stockMinimo, variante.controlaStock),
      })),
    )
    .filter((item) => esCritico(item.estado))
    .sort((a, b) => a.stock - b.stock);
}

// Inicio (#132): lo de hoy, lo que está en curso, lo que falta cobrar y el stock crítico.
export function calcularResumen(pedidos, productos, ahora = new Date()) {
  const { actual, anterior } = rangos("hoy", ahora);
  const ventas = vendidos(pedidos);
  const deHoy = ventas.filter(entre(actual));
  const enCurso = pedidos.filter((p) => ESTADOS_ACTIVOS.includes(p.estado));
  // Por cobrar: lo que todavía te deben, de cualquier fecha (no solo de hoy). Cuenta también lo Recibido, igual
  // que el filtro "Cobro: pendiente" de Pedidos al que lleva la tarjeta: si no, al tocarla se verían más pedidos
  // que el número de la tarjeta.
  const sinCobrar = noCancelados(pedidos).filter((p) => p.estadoCobro === "pendiente");
  const criticas = variantesCriticas(productos);

  return {
    ventasHoy: {
      total: sumar(deHoy),
      cobrados: contar(deHoy, "estadoCobro", "pagado"),
      variacion: variacion(sumar(deHoy), sumar(ventas.filter(entre(anterior)))),
    },
    porCobrar: { total: sumar(sinCobrar), cantidad: sinCobrar.length },
    enCurso: {
      total: enCurso.length,
      recibidos: contar(enCurso, "estado", "recibido"),
      enPreparacion: contar(enCurso, "estado", "en_preparacion"),
      listos: contar(enCurso, "estado", "listo"),
    },
    stock: {
      criticas,
      sinStock: contar(criticas, "estado", "sin_stock"),
      bajo: contar(criticas, "estado", "stock_bajo"),
    },
  };
}

// Barras chicas de "Ventas totales" (mapping desktop #133): de a 2 horas si es hoy (de 10 a 24, o desde antes si
// hubo ventas más temprano), los 7 días si es la semana y cada día si es el mes. Cada franja es [desde, hasta).
function franjas(periodo, ventas, ahora) {
  const [anio, mes, dia] = [ahora.getFullYear(), ahora.getMonth(), ahora.getDate()];
  if (periodo === "hoy") {
    const horas = ventas.map((p) => new Date(p.createdAt).getHours());
    const desde = Math.min(10, ...horas.map((hora) => hora - (hora % 2)));
    return Array.from({ length: (24 - desde) / 2 }, (_, i) => [new Date(anio, mes, dia, desde + i * 2), new Date(anio, mes, dia, desde + i * 2 + 2)]);
  }
  if (periodo === "semana") {
    const lunes = lunesDe(ahora);
    return Array.from({ length: 7 }, (_, i) => [sumarDias(lunes, i), sumarDias(lunes, i + 1)]);
  }
  const diasDelMes = new Date(anio, mes + 1, 0).getDate();
  return Array.from({ length: diasDelMes }, (_, i) => [new Date(anio, mes, i + 1), new Date(anio, mes, i + 2)]);
}

// Tramos de "Evolución de ventas y cobros": por día de esta semana (de lunes a hoy) si el período es hoy o la
// semana —el diseño muestra la semana para que el día tenga contexto— y por semana si es el mes (hasta la actual).
function tramosEvolucion(periodo, ahora) {
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const lista = [];
  if (periodo !== "mes") {
    for (let dia = lunesDe(ahora); dia <= hoy; dia = sumarDias(dia, 1)) lista.push([dia, sumarDias(dia, 1)]);
    return lista;
  }
  const primero = new Date(ahora.getFullYear(), ahora.getMonth(), 1);
  const finDeMes = new Date(ahora.getFullYear(), ahora.getMonth() + 1, 1);
  for (let lunes = lunesDe(primero); lunes <= hoy; lunes = sumarDias(lunes, 7)) {
    const siguiente = sumarDias(lunes, 7);
    lista.push([lunes < primero ? primero : lunes, siguiente > finDeMes ? finDeMes : siguiente]);
  }
  return lista;
}

// Más vendidos del período (#135, #138): unidades por producto sumando sus variantes, con lo que facturó y el
// producto del catálogo (precio y estado de stock; null si ya no existe).
function ranking(ventas, productos, cantidad = 5) {
  const porProducto = new Map();
  for (const item of ventas.flatMap((p) => p.items)) {
    const clave = item.productoId ?? item.producto;
    const previo = porProducto.get(clave) ?? { productoId: item.productoId ?? null, nombre: item.producto, unidades: 0, ingresos: 0 };
    porProducto.set(clave, { ...previo, unidades: previo.unidades + item.cantidad, ingresos: previo.ingresos + item.subtotal });
  }
  return [...porProducto.values()]
    .sort((a, b) => b.unidades - a.unidades || b.ingresos - a.ingresos)
    .slice(0, cantidad)
    .map((fila) => ({ ...fila, producto: productos.find((p) => p.id === fila.productoId) ?? null }));
}

const enMs = ([desde, hasta]) => [desde.getTime(), hasta.getTime()];

const SEMANA_MS = 7 * 24 * 60 * 60 * 1000;

// "Ventas semanales" del Inicio (nuevo diseño): los últimos 7 días, de hace 6 días a hoy (hoy es la última barra),
// así un lunes no aparece la semana vacía. Cuenta lo confirmado (#130), como el resto. La comparación es pareja:
// contra los 7 días anteriores hasta esta misma hora.
export function ventasUltimaSemana(pedidos, ahora = new Date()) {
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const desde = sumarDias(hoy, -6);
  const todos = vendidos(pedidos);
  const ventas = todos.filter(entre([desde.getTime(), sumarDias(hoy, 1).getTime()]));
  const anteriores = todos.filter(entre([desde.getTime() - SEMANA_MS, ahora.getTime() - SEMANA_MS]));
  return {
    total: sumar(ventas),
    cantidad: ventas.length,
    variacion: variacion(sumar(ventas), sumar(anteriores)),
    desde: desde.getTime(),
    hasta: hoy.getTime(),
    dias: Array.from({ length: 7 }, (_, i) => {
      const [inicio, fin] = enMs([sumarDias(desde, i), sumarDias(desde, i + 1)]);
      return { desde: inicio, total: sumar(ventas.filter(entre([inicio, fin]))) };
    }),
  };
}

// Reportes y métricas (#133) del período elegido: ventas (con sus barras chicas), pedidos por canal, cobros,
// evolución, ranking y stock. La evolución usa todas las ventas (no solo las del período): ver tramosEvolucion.
export function calcularReporte(pedidos, productos, periodo = "hoy", ahora = new Date()) {
  const { actual, anterior } = rangos(periodo, ahora);
  const todos = vendidos(pedidos);
  const ventas = todos.filter(entre(actual));
  // "Pedidos del día" cuenta todo lo que entró (también lo Recibido); ventas y cobros, solo lo confirmado.
  const delPeriodo = noCancelados(pedidos).filter(entre(actual));
  const esPagado = (p) => p.estadoCobro === "pagado";
  const pagados = ventas.filter(esPagado);
  const pendientes = ventas.filter((p) => !esPagado(p));
  const criticas = variantesCriticas(productos);

  const porOrigen = new Map();
  for (const pedido of delPeriodo) porOrigen.set(pedido.origen, (porOrigen.get(pedido.origen) ?? 0) + 1);

  return {
    periodo,
    ventas: {
      total: sumar(ventas),
      cantidad: ventas.length, // pedidos confirmados del período
      unidades: ventas.reduce((total, p) => total + p.unidades, 0),
      variacion: variacion(sumar(ventas), sumar(todos.filter(entre(anterior)))),
      franjas: franjas(periodo, ventas, ahora).map((franja) => {
        const [desde, hasta] = enMs(franja);
        return { desde, hasta, total: sumar(ventas.filter(entre([desde, hasta]))) };
      }),
    },
    pedidos: {
      total: delPeriodo.length,
      enCurso: delPeriodo.filter((p) => ESTADOS_ACTIVOS.includes(p.estado)).length,
      entregados: contar(delPeriodo, "estado", "entregado"),
      porOrigen: [...porOrigen].map(([origen, cantidad]) => ({ origen, cantidad })).sort((a, b) => b.cantidad - a.cantidad),
    },
    cobros: {
      pagado: { total: sumar(pagados), cantidad: pagados.length },
      pendiente: { total: sumar(pendientes), cantidad: pendientes.length },
    },
    evolucion: {
      porSemana: periodo === "mes",
      tramos: tramosEvolucion(periodo, ahora).map((tramo) => {
        const [desde, hasta] = enMs(tramo);
        const delTramo = todos.filter(entre([desde, hasta]));
        return { desde, hasta, pagado: sumar(delTramo.filter(esPagado)), pendiente: sumar(delTramo.filter((p) => !esPagado(p))) };
      }),
    },
    // 4 filas, como en el diseño: el ranking queda a la par del gráfico.
    ranking: ranking(ventas, productos, 4),
    stock: {
      criticas,
      sinStock: contar(criticas, "estado", "sin_stock"),
      bajo: contar(criticas, "estado", "stock_bajo"),
    },
  };
}
