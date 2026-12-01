// Punto único de pedidos para las pantallas. Elige el modo según services/config.js:
// datos de prueba (pedidos-mock.js) o la API de backend (pedidos-api.js). Mismas funciones en los dos.
import { USAR_MOCKS } from "@/services/config";
import * as real from "@/services/pedidos-api";
import * as mock from "@/services/pedidos-mock";

const modo = USAR_MOCKS ? mock : real;

export { datosFaltantes, ESTADOS_ACTIVOS, SIGUIENTE_ESTADO } from "@/services/pedidos-comun";

// Evento del navegador que avisa que cambió algún pedido (se creó, se confirmó, avanzó, se canceló o se cobró).
// Lo escucha el contador de Recibidos de la barra lateral, para actualizarse sin esperar a cambiar de pantalla.
export const EVENTO_PEDIDOS = "innovalab:pedidos-cambiaron";
const avisando =
  (tarea) =>
  async (...args) => {
    const resultado = await tarea(...args);
    if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENTO_PEDIDOS));
    return resultado;
  };

export const obtenerPedidos = (...args) => modo.obtenerPedidos(...args);
export const contarPedidosEnCurso = (...args) => modo.contarPedidosEnCurso(...args);
export const crearPedido = avisando((...args) => modo.crearPedido(...args));
export const confirmarPedido = avisando((...args) => modo.confirmarPedido(...args));
export const avanzarPedido = avisando((...args) => modo.avanzarPedido(...args));
export const cancelarPedido = avisando((...args) => modo.cancelarPedido(...args));
export const cambiarCobro = avisando((...args) => modo.cambiarCobro(...args));
export const completarDatos = (...args) => modo.completarDatos(...args);
