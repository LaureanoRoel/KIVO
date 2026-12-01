// Catálogo REAL contra la API de backend (/api/products). Mismas funciones y misma forma de datos que
// catalogo-mock.js; services/catalogo.js elige cuál usar. Endpoints: documentacion.md (raíz del repo).
import { api, ErrorDeApi, NoDisponible } from "@/services/api";
import { completarProducto, errorDeFoto, errorDeImagen, normalizarVariantes, validarAjuste } from "@/services/catalogo-comun";
import { aBodyProducto, aMovimiento, aProducto, MOTIVO_A_API } from "@/services/mapeos";
import { supabase } from "@/services/supabase";

const armar = (productoApi) => {
  const producto = aProducto(productoApi);
  return completarProducto(producto, producto.variantes);
};

// --- Foto del producto (docs/contratos.md, fila 7) --------------------------------------------------------
// El front sube la foto a Supabase Storage con la sesión del usuario, en la carpeta del emprendimiento activo, y
// manda la URL pública en POST/PATCH /products (imageUrl). Los permisos del bucket solo dejan escribir en las
// carpetas propias y backend rechaza (400, details.imageUrl) cualquier URL que no sea de esa carpeta.
const BUCKET_IMAGENES = "product-images";
const EXTENSIONES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

// Nombre simple, como pide backend (letras, números y guiones): un id al azar + la extensión.
// crypto.randomUUID solo existe en https o localhost (no al probar desde el celular por la IP); getRandomValues, siempre.
const idAleatorio = () =>
  crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");

// Supabase Storage responde el código en statusCode ("413", "415", "403"...) y el estado HTTP en status.
function mensajeDeSubida(error) {
  const codigo = Number(error?.statusCode) || Number(error?.status);
  if (codigo === 413) return "La foto pesa más de 5 MB. Probá con otra más liviana.";
  if (codigo === 415) return "Usá una foto JPG, PNG o WebP.";
  if (codigo === 401 || codigo === 403) return "No pudimos subir la foto: tu sesión no tiene permiso en este emprendimiento. Ingresá de nuevo y probá otra vez.";
  return "No pudimos subir la foto. Revisá tu conexión y probá de nuevo.";
}

// Sube la foto a <emprendimientoId>/<id>.<ext> y devuelve la URL pública tal cual la arma Supabase.
async function subirImagen(emprendimientoId, archivo) {
  const problema = errorDeImagen(archivo);
  if (problema) throw errorDeFoto(problema);
  if (!supabase) throw errorDeFoto("No pudimos subir la foto: falta configurar Supabase en este equipo.");
  const ruta = `${emprendimientoId}/${idAleatorio()}.${EXTENSIONES[archivo.type]}`;
  const bucket = supabase.storage.from(BUCKET_IMAGENES);
  const { error } = await bucket.upload(ruta, archivo, { contentType: archivo.type, cacheControl: "31536000", upsert: false });
  if (error) throw errorDeFoto(mensajeDeSubida(error));
  return bucket.getPublicUrl(ruta).data.publicUrl;
}

// La ruta dentro del bucket ("<emprendimientoId>/<archivo>") de una URL de product-images; null si es de otro lado.
function rutaDeImagen(emprendimientoId, url) {
  const marca = `/storage/v1/object/public/${BUCKET_IMAGENES}/`;
  const posicion = typeof url === "string" ? url.indexOf(marca) : -1;
  if (posicion < 0) return null;
  const ruta = decodeURI(url.slice(posicion + marca.length));
  return ruta.startsWith(`${emprendimientoId}/`) ? ruta : null;
}

// Borra una foto que ya no usa ningún producto. Si no se puede, el archivo queda y no pasa nada más.
async function borrarImagen(emprendimientoId, url) {
  const ruta = rutaDeImagen(emprendimientoId, url);
  if (!ruta || !supabase) return;
  try {
    await supabase.storage.from(BUCKET_IMAGENES).remove([ruta]);
  } catch {
    // sin conexión: queda el archivo suelto, sin efecto para la persona
  }
}

// Todos los productos (activos y pausados) con sus variantes.
// GET /products trae todos SIN variantes y GET /products/active trae los activos CON variantes:
// los pausados se piden de a uno (GET /products/:id) para tener también su precio y stock.
export async function obtenerProductos(emprendimientoId) {
  const opciones = { emprendimientoId };
  const [todos, activos] = await Promise.all([api.get("/products", opciones), api.get("/products/active", opciones)]);
  const pausados = await Promise.all(todos.filter((p) => !p.isActive).map((p) => api.get(`/products/${p.id}`, opciones)));
  const conVariantes = new Map([...activos, ...pausados].map((p) => [p.id, p]));
  // Backend los manda del más nuevo al más viejo; el listado espera el orden de carga (viejo → nuevo).
  return [...todos]
    .reverse()
    .map((p) => conVariantes.get(p.id))
    .filter(Boolean)
    .map(armar);
}

// null si no existe o es de otro emprendimiento (backend responde 404): la pantalla muestra "no encontrado".
export async function obtenerProducto(emprendimientoId, productoId) {
  try {
    return armar(await api.get(`/products/${productoId}`, { emprendimientoId }));
  } catch (error) {
    if (error instanceof ErrorDeApi && error.estado === 404) return null;
    throw error;
  }
}

// datos.imagen: { archivo } si se eligió una foto. Primero se sube y después se crea el producto con su URL.
// Si el producto no se crea, la foto se borra. Si backend todavía no guarda la foto al crear (la versión anterior la
// descarta sin avisar), se manda en un PATCH; si tampoco queda, se borra y el producto vuelve con sinFoto para
// avisarlo. Nunca se repite el alta: el producto ya existe.
export async function crearProducto(emprendimientoId, datos) {
  const opciones = { emprendimientoId };
  const imageUrl = datos.imagen?.archivo ? await subirImagen(emprendimientoId, datos.imagen.archivo) : undefined;
  let creado;
  try {
    creado = await api.post("/products", aBodyProducto(datos, normalizarVariantes(datos), imageUrl), opciones);
  } catch (error) {
    if (imageUrl) await borrarImagen(emprendimientoId, imageUrl);
    throw error;
  }
  if (!imageUrl || creado.imageUrl === imageUrl) return armar(creado);
  try {
    const actualizado = await api.patch(`/products/${creado.id}`, { imageUrl }, opciones);
    if (actualizado?.imageUrl === imageUrl) return armar({ ...creado, imageUrl });
  } catch {
    // el producto quedó creado: se avisa que falta la foto en vez de mostrar un error
  }
  await borrarImagen(emprendimientoId, imageUrl);
  return { ...armar(creado), sinFoto: true };
}

// Lo que el servidor ya permite: nombre, descripción y foto (PATCH /products/:id) y stock (ajuste con movimiento).
// Precio, stock mínimo, nombres de variantes y agregar/quitar variantes todavía no: si cambió algo de eso,
// avisamos ANTES de tocar nada, para no guardar a medias.
export async function actualizarProducto(emprendimientoId, productoId, datos) {
  const opciones = { emprendimientoId };
  const actual = await obtenerProducto(emprendimientoId, productoId);
  if (!actual) throw new Error("No encontramos este producto en tu catálogo.");

  const recibidas = normalizarVariantes(datos);
  const noSoportado = new Set();
  if (recibidas.length !== actual.variantes.length || recibidas.some((v) => !v.id)) noSoportado.add("agregar o quitar variantes");
  for (const v of recibidas) {
    const antes = actual.variantes.find((a) => a.id === v.id);
    if (!antes) continue;
    if (antes.precio !== v.precio) noSoportado.add("precios");
    if (antes.stockMinimo !== v.stockMinimo) noSoportado.add("el aviso de stock mínimo");
    if (datos.tieneVariantes && antes.nombreVariante !== v.nombreVariante) noSoportado.add("nombres de variantes");
  }
  if (noSoportado.size) {
    const lista = [...noSoportado];
    const cambios = lista.length > 1 ? `${lista.slice(0, -1).join(", ")} y ${lista.at(-1)}` : lista[0];
    throw new NoDisponible(
      `Por ahora se puede cambiar el nombre, la descripción, la foto y el stock. Cambiar ${cambios} todavía no está disponible.`,
    );
  }

  // Foto (datos.imagen): { archivo } para cambiarla, null para quitarla, undefined si no se tocó. Se sube recién acá,
  // después de revisar que el resto del cambio se puede guardar.
  const anterior = actual.imagen;
  let imageUrl;
  if (datos.imagen?.archivo) imageUrl = await subirImagen(emprendimientoId, datos.imagen.archivo);
  else if (datos.imagen === null && anterior) imageUrl = null;

  const cambios = {};
  if (datos.nombre !== actual.nombre || datos.descripcion !== actual.descripcion) Object.assign(cambios, { name: datos.nombre, description: datos.descripcion });
  if (imageUrl !== undefined) cambios.imageUrl = imageUrl;
  let sinFoto = false;
  if (Object.keys(cambios).length) {
    let respuesta;
    try {
      respuesta = await api.patch(`/products/${productoId}`, cambios, opciones);
    } catch (error) {
      if (imageUrl) await borrarImagen(emprendimientoId, imageUrl); // la foto nueva no quedó en el producto
      throw error;
    }
    if (imageUrl !== undefined) {
      // Quedó la foto nueva (o se quitó): la anterior ya no la usa nadie. Si no quedó, se borra la nueva y se avisa.
      if ((respuesta?.imageUrl ?? null) === imageUrl) {
        if (anterior) await borrarImagen(emprendimientoId, anterior);
      } else {
        sinFoto = true;
        if (imageUrl) await borrarImagen(emprendimientoId, imageUrl);
      }
    }
  }
  for (const v of recibidas) {
    const diferencia = v.stockDisponible - actual.variantes.find((a) => a.id === v.id).stockDisponible;
    // El ajuste queda registrado en stockHistory con su tipo (backend).
    if (diferencia !== 0) await api.patch(`/products/variants/${v.id}/stock`, { quantity: diferencia, type: "ADJUSTMENT" }, opciones);
  }
  const guardado = await obtenerProducto(emprendimientoId, productoId);
  return sinFoto ? { ...guardado, sinFoto } : guardado;
}

// Pausar = baja lógica (PATCH /:id/deactivate). Reactivar: PATCH /:id con isActive (actualización genérica).
// Cambiar o quitar solo la foto, desde la tarjeta de Mi catálogo (archivo: la foto nueva; null: quitarla). Las
// mismas reglas que al editar el producto (fila 7): se sube a la carpeta del emprendimiento, se guarda con
// PATCH imageUrl y, si el PATCH falla o backend no la guarda, se borra la nueva. Si quedó, se borra la anterior.
export async function cambiarFoto(emprendimientoId, productoId, archivo) {
  const opciones = { emprendimientoId };
  const actual = await obtenerProducto(emprendimientoId, productoId);
  if (!actual) throw new Error("No encontramos este producto en tu catálogo.");
  const anterior = actual.imagen ?? null;
  if (!archivo && !anterior) return actual;
  const imageUrl = archivo ? await subirImagen(emprendimientoId, archivo) : null;
  let respuesta;
  try {
    respuesta = await api.patch(`/products/${productoId}`, { imageUrl }, opciones);
  } catch (error) {
    if (imageUrl) await borrarImagen(emprendimientoId, imageUrl);
    throw error;
  }
  if ((respuesta?.imageUrl ?? null) !== imageUrl) {
    if (imageUrl) await borrarImagen(emprendimientoId, imageUrl);
    throw new NoDisponible("Todavía no se puede guardar la foto del producto.");
  }
  if (anterior) await borrarImagen(emprendimientoId, anterior);
  return obtenerProducto(emprendimientoId, productoId);
}

export async function cambiarActivo(emprendimientoId, productoId, activo) {
  const opciones = { emprendimientoId };
  if (activo) await api.patch(`/products/${productoId}`, { isActive: true }, opciones);
  else await api.patch(`/products/${productoId}/deactivate`, undefined, opciones);
}

// Ajuste de stock con motivo (#93). Backend actualiza el stock, guarda el movimiento en stockHistory
// con su tipo y responde 400 si dejaría el stock en negativo.
export async function ajustarStock(emprendimientoId, varianteId, { cantidad, motivo }) {
  const error = validarAjuste({ cantidad, motivo });
  if (error) throw new Error(error);
  const respuesta = await api.patch(
    `/products/variants/${varianteId}/stock`,
    { quantity: cantidad, type: MOTIVO_A_API[motivo] },
    { emprendimientoId },
  );
  return { varianteId: respuesta.variantId, stockDisponible: respuesta.stock };
}

// Historial de stock del producto (#93): GET /api/products/variants/:id/stock-history de cada variante,
// todo junto y del más nuevo al más viejo. El stock inicial (al crear el producto) no figura como movimiento.
export async function obtenerMovimientos(emprendimientoId, productoId) {
  const producto = await obtenerProducto(emprendimientoId, productoId);
  if (!producto) return [];
  const porVariante = await Promise.all(
    producto.variantes.map(async (variante) => {
      const movimientos = await api.get(`/products/variants/${variante.id}/stock-history?limit=50`, { emprendimientoId });
      return movimientos.map((m) => aMovimiento(m, variante));
    }),
  );
  return porVariante.flat().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

// Para los pedidos: datos de cada variante (nombre, producto, stock) a partir del catálogo.
export async function variantesPorId(emprendimientoId) {
  const productos = await obtenerProductos(emprendimientoId);
  return Object.fromEntries(
    productos.flatMap((p) =>
      p.variantes.map((v) => [
        v.id,
        {
          productoId: p.id,
          producto: p.nombre,
          variante: p.tieneVariantes ? v.nombreVariante : null,
          stockDisponible: v.stockDisponible,
          controlaStock: v.controlaStock,
        },
      ]),
    ),
  );
}
