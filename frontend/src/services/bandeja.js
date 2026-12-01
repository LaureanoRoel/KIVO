// Punto único de la Bandeja de WhatsApp para las pantallas. Elige el modo según services/config.js:
// charlas de ejemplo (bandeja-mock.js) o la API de backend (bandeja-api.js, /api/inbox).
import * as real from "@/services/bandeja-api";
import * as mock from "@/services/bandeja-mock";
import { USAR_MOCKS } from "@/services/config";

const modo = USAR_MOCKS ? mock : real;

// Evento del navegador cuando cambia algo de una charla (leída, contestada…): el número de "WhatsApp" del menú lo
// escucha para volver a contar sin esperar al próximo minuto.
export const EVENTO_BANDEJA = "innovalab:bandeja-cambio";
const avisando =
  (tarea) =>
  async (...args) => {
    const resultado = await tarea(...args);
    if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENTO_BANDEJA));
    return resultado;
  };

// [{ id, iaActiva, noLeidos, notas, ultimoMensajeEn, ultimoDelClienteEn, contacto: { nombre, telefono, etapa, clienteId }, ultimoMensaje }]
export const obtenerConversaciones = (...args) => modo.obtenerConversaciones(...args);
// [{ id, entrante, autor: "cliente" | "ia" | "vos", tipo, texto, estado, fecha }]
export const obtenerMensajes = (...args) => modo.obtenerMensajes(...args);
// [{ id, estado, origen, estadoCobro, total, observaciones, createdAt }]
export const obtenerPedidosDeConversacion = (...args) => modo.obtenerPedidosDeConversacion(...args);
// (emprendimientoId, conversacionId, { iaActiva?, notas?, leida?, etapa? })
export const actualizarConversacion = avisando((...args) => modo.actualizarConversacion(...args));
// (emprendimientoId, conversacionId, texto) → { iaActiva: false }
export const enviarMensaje = avisando((...args) => modo.enviarMensaje(...args));
