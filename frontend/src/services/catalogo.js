// Punto único del catálogo para las pantallas. Elige el modo según services/config.js:
// datos de prueba (catalogo-mock.js) o la API de backend (catalogo-api.js). Mismas funciones en los dos.
import * as real from "@/services/catalogo-api";
import * as mock from "@/services/catalogo-mock";
import { USAR_MOCKS } from "@/services/config";

const modo = USAR_MOCKS ? mock : real;

export {
  errorDeImagen,
  esCritico,
  estadoDeStock,
  ESTADOS_CRITICOS,
  IMAGEN_PRODUCTO,
  MOTIVOS_AJUSTE,
  StockInsuficiente,
  TIPOS_MOVIMIENTO,
  TOPES,
  VARIANTE_UNICA,
} from "@/services/catalogo-comun";

export const obtenerProductos = (...args) => modo.obtenerProductos(...args);
export const obtenerProducto = (...args) => modo.obtenerProducto(...args);
export const crearProducto = (...args) => modo.crearProducto(...args);
export const actualizarProducto = (...args) => modo.actualizarProducto(...args);
export const cambiarActivo = (...args) => modo.cambiarActivo(...args);
export const cambiarFoto = (...args) => modo.cambiarFoto(...args);
export const obtenerMovimientos = (...args) => modo.obtenerMovimientos(...args);
export const ajustarStock = (...args) => modo.ajustarStock(...args);
