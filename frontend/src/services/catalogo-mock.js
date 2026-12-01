// Catálogo SIMULADO con persistencia (#37, #38): el modo de prueba. Siempre filtra por emprendimiento
// (aislamiento, docs/decisiones.md §6). services/catalogo.js elige entre este archivo y catalogo-api.js.
//
// "Base de datos": los productos de src/mocks/ como punto de partida + los cambios que se hacen
// desde la app, guardados en el localStorage de este navegador.
// Como en el diccionario de backend, el precio y el stock viven en las VARIANTES: un producto sin
// variantes tiene una sola, llamada "Universal".
import { productos as productosSemilla, variantes as variantesSemilla } from "@/mocks/productos";
import { pedidos as pedidosSemilla } from "@/mocks/pedidos";
import { achicarFoto, leerComoDataUrl } from "@/lib/imagenes";
import { completarProducto, errorDeFoto, errorDeImagen, MOTIVOS_AJUSTE, normalizarVariantes, StockInsuficiente, validarAjuste } from "@/services/catalogo-comun";
import { simularRed } from "@/services/red";

// Foto en el modo de prueba: no hay Storage, así que se guarda chica (600 px, JPEG) como data URL en el
// localStorage, que tiene poco lugar. Mismas reglas que el modo real (JPG, PNG o WebP de hasta 5 MB).
async function fotoDePrueba(archivo) {
  const problema = errorDeImagen(archivo);
  if (problema) throw errorDeFoto(problema);
  return leerComoDataUrl(await achicarFoto(archivo, { ladoMaximo: 600, calidad: 0.8 }));
}

// datos.imagen: { archivo } para poner o cambiar la foto, null para quitarla, undefined si no se tocó.
async function imagenNueva(imagen, actual = null) {
  if (imagen === undefined) return actual;
  return imagen?.archivo ? fotoDePrueba(imagen.archivo) : null;
}

const CLAVE = "innovalab:catalogo";

function leerTabla() {
  try {
    const guardada = JSON.parse(localStorage.getItem(CLAVE));
    if (guardada) return guardada;
  } catch {
    // Sin localStorage o con datos rotos: se arranca de la semilla.
  }
  return { productos: productosSemilla, variantes: variantesSemilla, movimientos: [] };
}

function movimiento(varianteId, cantidad, tipoMovimiento) {
  return { id: `mov-${crypto.randomUUID()}`, varianteId, cantidad, tipoMovimiento, createdAt: new Date().toISOString() };
}

function guardarTabla(tabla) {
  localStorage.setItem(CLAVE, JSON.stringify(tabla));
}

// Producto con SUS variantes y los valores calculados (catalogo-comun.js).
const armarProducto = (producto, variantes) => completarProducto(producto, variantes.filter((v) => v.productoId === producto.id));

const delEmprendimiento = (emprendimientoId) => (p) => p.emprendimientoId === emprendimientoId;
// Pedidos guardados por services/pedidos.js (se leen acá directo para no importar ese servicio en círculo).
function pedidosGuardados() {
  try {
    return JSON.parse(localStorage.getItem("innovalab:pedidos")) ?? pedidosSemilla;
  } catch {
    return pedidosSemilla;
  }
}
const varianteEnUso = (varianteId) => pedidosGuardados().some((p) => p.items.some((i) => i.varianteId === varianteId));

export async function obtenerProductos(emprendimientoId) {
  await simularRed();
  const { productos, variantes } = leerTabla();
  return productos.filter(delEmprendimiento(emprendimientoId)).map((p) => armarProducto(p, variantes));
}

// null si no existe o es de otro emprendimiento: la pantalla muestra "no encontrado" (decisiones §6).
export async function obtenerProducto(emprendimientoId, productoId) {
  await simularRed();
  const { productos, variantes } = leerTabla();
  const producto = productos.find((p) => p.id === productoId && p.emprendimientoId === emprendimientoId);
  return producto ? armarProducto(producto, variantes) : null;
}

export async function crearProducto(emprendimientoId, datos) {
  await simularRed(400);
  const imagen = await imagenNueva(datos.imagen);
  const tabla = leerTabla();
  const producto = {
    id: `prod-${crypto.randomUUID()}`,
    emprendimientoId,
    nombre: datos.nombre,
    descripcion: datos.descripcion,
    imagen,
    tieneVariantes: datos.tieneVariantes,
    activo: true,
  };
  const nuevas = normalizarVariantes(datos).map((v) => ({ ...v, id: `var-${crypto.randomUUID()}`, productoId: producto.id }));
  const movimientos = nuevas.filter((v) => v.stockDisponible > 0).map((v) => movimiento(v.id, v.stockDisponible, "stock_inicial"));
  guardarTabla({
    productos: [...tabla.productos, producto],
    variantes: [...tabla.variantes, ...nuevas],
    movimientos: [...(tabla.movimientos ?? []), ...movimientos],
  });
  return armarProducto(producto, nuevas);
}

export async function actualizarProducto(emprendimientoId, productoId, datos) {
  await simularRed(400);
  const tabla = leerTabla();
  const actual = tabla.productos.find((p) => p.id === productoId && p.emprendimientoId === emprendimientoId);
  if (!actual) throw new Error("No encontramos este producto en tu catálogo.");

  const recibidas = normalizarVariantes(datos);
  const anteriores = tabla.variantes.filter((v) => v.productoId === productoId);
  const quitadas = anteriores.filter((v) => !recibidas.some((r) => r.id === v.id));
  const conPedidos = quitadas.find((v) => varianteEnUso(v.id));
  if (conPedidos) {
    throw new Error(
      `La variante "${conPedidos.nombreVariante}" ya tiene pedidos, así que no se puede quitar. Podés dejarla con stock 0.`,
    );
  }

  const imagen = await imagenNueva(datos.imagen, actual.imagen ?? null);
  const producto = { ...actual, nombre: datos.nombre, descripcion: datos.descripcion, imagen, tieneVariantes: datos.tieneVariantes };
  const variantes = recibidas.map((v) => ({ ...v, id: v.id || `var-${crypto.randomUUID()}`, productoId }));

  // Cada cambio de stock queda registrado: variante nueva → stock inicial; existente → ajuste por la diferencia.
  const movimientos = variantes.flatMap((v) => {
    const antes = anteriores.find((a) => a.id === v.id);
    if (!antes) return v.stockDisponible > 0 ? [movimiento(v.id, v.stockDisponible, "stock_inicial")] : [];
    const diferencia = v.stockDisponible - antes.stockDisponible;
    return diferencia !== 0 ? [movimiento(v.id, diferencia, "ajuste_manual")] : [];
  });

  guardarTabla({
    productos: tabla.productos.map((p) => (p.id === productoId ? producto : p)),
    variantes: [...tabla.variantes.filter((v) => v.productoId !== productoId), ...variantes],
    movimientos: [...(tabla.movimientos ?? []), ...movimientos],
  });
  return armarProducto(producto, variantes);
}

// Cambiar o quitar solo la foto (archivo: la foto nueva; null: quitarla), como en el modo real.
export async function cambiarFoto(emprendimientoId, productoId, archivo) {
  await simularRed(400);
  const tabla = leerTabla();
  const actual = tabla.productos.find((p) => p.id === productoId && p.emprendimientoId === emprendimientoId);
  if (!actual) throw new Error("No encontramos este producto en tu catálogo.");
  const producto = { ...actual, imagen: archivo ? await fotoDePrueba(archivo) : null };
  guardarTabla({ ...tabla, productos: tabla.productos.map((p) => (p.id === productoId ? producto : p)) });
  return armarProducto(producto, tabla.variantes);
}

// Activo / Pausado (#35). Es la "baja lógica" del MVP: un producto no se borra, se pausa.
export async function cambiarActivo(emprendimientoId, productoId, activo) {
  await simularRed(150);
  const tabla = leerTabla();
  if (!tabla.productos.some((p) => p.id === productoId && p.emprendimientoId === emprendimientoId)) {
    throw new Error("No encontramos este producto en tu catálogo.");
  }
  guardarTabla({ ...tabla, productos: tabla.productos.map((p) => (p.id === productoId ? { ...p, activo } : p)) });
}

// Ajuste de stock con motivo (#93): cantidad con signo (+ entra, − sale). Queda en el historial con su tipo.
export async function ajustarStock(emprendimientoId, varianteId, { cantidad, motivo }) {
  await simularRed();
  const tabla = leerTabla();
  const variante = tabla.variantes.find((v) => v.id === varianteId);
  if (!variante || !tabla.productos.some((p) => p.id === variante.productoId && p.emprendimientoId === emprendimientoId)) {
    throw new Error("No encontramos esa variante en tu catálogo.");
  }
  const error = validarAjuste({ cantidad, motivo, stockActual: variante.stockDisponible, controlaStock: variante.controlaStock !== false });
  if (error) throw new Error(error);

  const stockDisponible = variante.stockDisponible + cantidad;
  guardarTabla({
    ...tabla,
    variantes: tabla.variantes.map((v) => (v.id === varianteId ? { ...v, stockDisponible } : v)),
    movimientos: [...(tabla.movimientos ?? []), movimiento(varianteId, cantidad, MOTIVOS_AJUSTE[motivo].tipo)],
  });
  return { varianteId, stockDisponible };
}

// Historial de stock de un producto, del más nuevo al más viejo (#93: vista de movimientos).
// Con backend: historial_stock filtrado por las variantes del producto.
export async function obtenerMovimientos(emprendimientoId, productoId) {
  await simularRed();
  const { productos, variantes, movimientos = [] } = leerTabla();
  if (!productos.some((p) => p.id === productoId && p.emprendimientoId === emprendimientoId)) return [];
  const propias = variantes.filter((v) => v.productoId === productoId);
  return movimientos
    .filter((m) => propias.some((v) => v.id === m.varianteId))
    .map((m) => ({ ...m, nombreVariante: propias.find((v) => v.id === m.varianteId).nombreVariante }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

// --- Stock comprometido por pedidos (docs/decisiones.md §2) ---------------------------------------
// Con backend esto lo hacen las funciones confirmar_pedido / cancelar_pedido de Postgres, en una
// transacción. Acá se simula igual: primero se revisa TODO y, si algo no alcanza, no se toca nada.

// Nombre de producto y variante de cada ítem (lectura local, sin "red"; la usa pedidos-mock.js).
export function describirVariantes(varianteIds) {
  const { productos, variantes } = leerTabla();
  return Object.fromEntries(
    varianteIds.map((id) => {
      const variante = variantes.find((v) => v.id === id);
      const producto = variante && productos.find((p) => p.id === variante.productoId);
      return [
        id,
        {
          productoId: producto?.id ?? null,
          producto: producto?.nombre ?? "Producto eliminado",
          variante: producto?.tieneVariantes ? variante.nombreVariante : null,
          stockDisponible: variante?.stockDisponible ?? 0,
          stockMinimo: variante?.stockMinimo ?? 0,
          controlaStock: variante?.controlaStock !== false,
          precio: variante?.precio ?? 0,
          activo: Boolean(producto?.activo),
          emprendimientoId: producto?.emprendimientoId ?? null,
        },
      ];
    }),
  );
}

// sentido: "descontar" al pasar a preparación (movimiento "venta") o "restituir" al cancelar ("devolución").
export function moverStockPorPedido(emprendimientoId, pedido, sentido) {
  const tabla = leerTabla();
  const propias = new Set(tabla.productos.filter(delEmprendimiento(emprendimientoId)).map((p) => p.id));
  const signo = sentido === "descontar" ? -1 : 1;

  if (sentido === "descontar") {
    for (const item of pedido.items) {
      const variante = tabla.variantes.find((v) => v.id === item.varianteId && propias.has(v.productoId));
      if (!variante || variante.stockDisponible < item.cantidad) {
        const producto = tabla.productos.find((p) => p.id === variante?.productoId);
        throw new StockInsuficiente({
          varianteId: item.varianteId,
          producto: producto?.nombre ?? "un producto",
          variante: producto?.tieneVariantes ? variante.nombreVariante : null,
          disponible: variante?.stockDisponible ?? 0,
          necesita: item.cantidad,
        });
      }
    }
  }

  const variantes = tabla.variantes.map((v) => {
    const item = pedido.items.find((i) => i.varianteId === v.id && propias.has(v.productoId));
    return item ? { ...v, stockDisponible: v.stockDisponible + signo * item.cantidad } : v;
  });
  const movimientos = pedido.items.map((item) => ({
    ...movimiento(item.varianteId, signo * item.cantidad, sentido === "descontar" ? "venta" : "devolución"),
    pedidoId: pedido.id,
  }));
  guardarTabla({ ...tabla, variantes, movimientos: [...(tabla.movimientos ?? []), ...movimientos] });
}
