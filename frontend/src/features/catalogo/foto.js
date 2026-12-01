// Foto elegida para un producto, lista para subir (docs/contratos.md, fila 7): JPG, PNG o WebP de hasta 5 MB.
// Una más pesada se achica sola (como en el formulario del producto), para no rechazar la foto recién sacada con
// el celular. Si no sirve, falla con el mensaje para la persona.
import { achicarFoto } from "@/lib/imagenes";
import { errorDeImagen, IMAGEN_PRODUCTO } from "@/services/catalogo";

export const TIPOS_FOTO = IMAGEN_PRODUCTO.tipos.join(",");

export async function prepararFoto(elegida) {
  if (!IMAGEN_PRODUCTO.tipos.includes(elegida.type)) throw new Error("Usá una foto JPG, PNG o WebP.");
  let archivo = elegida;
  let aviso = "";
  if (archivo.size > IMAGEN_PRODUCTO.pesoMaximo) {
    try {
      archivo = await achicarFoto(archivo);
    } catch {
      throw new Error("No pudimos leer esa foto. Probá con otra.");
    }
    aviso = "La foto pesaba más de 5 MB: la achicamos para subirla.";
  }
  const problema = errorDeImagen(archivo);
  if (problema) throw new Error(problema);
  return { archivo, aviso };
}
