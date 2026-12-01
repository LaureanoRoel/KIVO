// Comprueba que la imagen de un producto sea del bucket product-images y de la carpeta
// del emprendimiento activo. Sin esto, el front (o cualquiera con un token) podría
// guardar como imagen una URL cualquiera: un sitio externo, o un archivo de otro negocio.
//
// La URL válida tiene la forma:
//   <SUPABASE_URL>/storage/v1/object/public/product-images/<businessId>/<archivo>
// y la sube el front con la sesión del usuario (los permisos del bucket ya impiden
// escribir en carpetas ajenas; esto cierra el lado de la URL que se guarda).

const BUCKET = 'product-images';
const EXTENSIONES = /\.(jpe?g|png|webp)$/i;
const SEGMENTO = /^[A-Za-z0-9._-]+$/;

// Devuelve null si la URL es válida, o el mensaje de error.
function errorDeImageUrl(valor, businessId, supabaseUrl = process.env.SUPABASE_URL) {
  let url;
  let base;
  try {
    url = new URL(valor);
    base = new URL(supabaseUrl);
  } catch {
    return 'La imagen tiene que ser una URL válida';
  }

  if (url.protocol !== base.protocol || url.host !== base.host) {
    return 'La imagen tiene que estar guardada en el almacenamiento de la app';
  }
  if (url.search || url.hash || url.username || url.password) {
    return 'La URL de la imagen no puede llevar parámetros';
  }

  // new URL ya resolvió los "." y ".." del camino: lo que queda es el camino real.
  const prefijo = `/storage/v1/object/public/${BUCKET}/${businessId}/`;
  if (!url.pathname.startsWith(prefijo)) {
    return 'La imagen tiene que estar en la carpeta de tu emprendimiento';
  }

  const resto = url.pathname.slice(prefijo.length).split('/');
  const valido =
    resto.every((s) => SEGMENTO.test(s) && !/^\.+$/.test(s)) && EXTENSIONES.test(resto[resto.length - 1]);
  if (!valido) {
    return 'La imagen tiene que ser un archivo JPG, PNG o WebP con un nombre simple';
  }
  return null;
}

// Middleware: va después de validate(...) y antes del controller. Solo mira imageUrl si viene
// (null en un PATCH quita la imagen y se acepta).
const checkProductImage = (req, res, next) => {
  const valor = req.body && req.body.imageUrl;
  if (valor === undefined || valor === null) return next();

  const mensaje = errorDeImageUrl(valor, req.businessId);
  if (mensaje) {
    return res.status(400).json({
      error: 'Datos inválidos',
      details: { imageUrl: [mensaje] },
    });
  }
  next();
};

module.exports = { checkProductImage, errorDeImageUrl };
