// Bandeja de WhatsApp en modo real: /api/inbox (rama de backend feature/backend-bandeja-whatsapp-ia, ver
// docs/bandeja-whatsapp-ia.md en esa rama). Los mensajes llegan por el webhook; la IA arma los pedidos y contesta, y
// el emprendedor puede escribir él (eso apaga la IA en esa charla).
// Si la API todavía no tiene esas rutas (404 "Ruta no encontrada"), la pantalla avisa que no está conectada.
import { api, NoDisponible } from "@/services/api";
import { aBodyConversacion, aConversacion, aMensaje, aPedidoDeConversacion } from "@/services/mapeos";

function siNoHayBandeja(error) {
  if (error.estado === 404 && /ruta no encontrada/i.test(error.cuerpo?.error ?? error.message)) {
    throw new NoDisponible("La bandeja de WhatsApp todavía no está conectada.");
  }
  throw error;
}

const ruta = (id, resto = "") => `/inbox/conversations/${encodeURIComponent(id)}${resto}`;

export async function obtenerConversaciones(emprendimientoId, { noLeidas = false } = {}) {
  try {
    const lista = await api.get(`/inbox/conversations${noLeidas ? "?unread=true" : ""}`, { emprendimientoId });
    return lista.map(aConversacion);
  } catch (error) {
    return siNoHayBandeja(error);
  }
}

export async function obtenerMensajes(emprendimientoId, conversacionId) {
  return (await api.get(ruta(conversacionId, "/messages"), { emprendimientoId })).map(aMensaje);
}

export async function obtenerPedidosDeConversacion(emprendimientoId, conversacionId) {
  return (await api.get(ruta(conversacionId, "/orders"), { emprendimientoId })).map(aPedidoDeConversacion);
}

// cambios: { iaActiva?, notas?, leida?, etapa? }. Devuelve lo que confirmó backend.
export async function actualizarConversacion(emprendimientoId, conversacionId, cambios) {
  const r = await api.patch(ruta(conversacionId), aBodyConversacion(cambios), { emprendimientoId });
  return { iaActiva: r.aiEnabled, noLeidos: r.unreadCount, notas: r.notes };
}

// El emprendedor le escribe al cliente. Backend solo deja hacerlo hasta 24 h después del último mensaje del cliente
// (409 con un mensaje claro) y apaga la IA de esa charla. Los 4xx traen su mensaje amable en el error.
export async function enviarMensaje(emprendimientoId, conversacionId, texto) {
  await api.post(ruta(conversacionId, "/messages"), { body: texto }, { emprendimientoId });
  return { iaActiva: false };
}
