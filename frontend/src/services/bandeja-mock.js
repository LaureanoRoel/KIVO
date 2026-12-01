// Bandeja de WhatsApp en modo de prueba: charlas de ejemplo (mocks/conversaciones.js) en memoria, con las mismas
// funciones y la misma forma que el modo real (bandeja-api.js). Al recargar la página vuelven a empezar.
import { conversacionesSemilla } from "@/mocks/conversaciones";
import { obtenerPedidos } from "@/services/pedidos-mock";
import { simularRed } from "@/services/red";

const VENTANA_MS = 24 * 60 * 60 * 1000; // WhatsApp deja escribir texto libre hasta 24 h después del último mensaje del cliente
const hace = (minutos) => new Date(Date.now() - minutos * 60 * 1000).toISOString();

let tabla = null;
function conversaciones() {
  tabla ??= conversacionesSemilla.map((c) => ({
    ...c,
    contacto: { ...c.contacto },
    mensajes: c.mensajes.map((m, i) => ({ id: `${c.id}-${i}`, entrante: m.autor === "cliente", autor: m.autor, tipo: "text", texto: m.texto, estado: null, fecha: hace(m.hace) })),
  }));
  return tabla;
}

function buscar(emprendimientoId, id) {
  const conversacion = conversaciones().find((c) => c.id === id && c.emprendimientoId === emprendimientoId);
  if (!conversacion) throw new Error("No encontramos esa conversación.");
  return conversacion;
}

const ultimoDelCliente = (c) => [...c.mensajes].reverse().find((m) => m.entrante) ?? null;

function resumen(c) {
  const ultimo = c.mensajes.at(-1) ?? null;
  return {
    id: c.id,
    iaActiva: c.iaActiva,
    noLeidos: c.noLeidos,
    notas: c.notas,
    ultimoMensajeEn: ultimo?.fecha ?? null,
    ultimoDelClienteEn: ultimoDelCliente(c)?.fecha ?? null,
    contacto: { ...c.contacto },
    ultimoMensaje: ultimo,
  };
}

export async function obtenerConversaciones(emprendimientoId, { noLeidas = false } = {}) {
  await simularRed();
  return conversaciones()
    .filter((c) => c.emprendimientoId === emprendimientoId && (!noLeidas || c.noLeidos > 0))
    .map(resumen)
    .sort((a, b) => (b.ultimoMensajeEn ?? "").localeCompare(a.ultimoMensajeEn ?? ""));
}

export async function obtenerMensajes(emprendimientoId, conversacionId) {
  await simularRed();
  return [...buscar(emprendimientoId, conversacionId).mensajes];
}

export async function obtenerPedidosDeConversacion(emprendimientoId, conversacionId) {
  const { contacto } = buscar(emprendimientoId, conversacionId);
  if (!contacto.clienteId) return [];
  const pedidos = await obtenerPedidos(emprendimientoId);
  return pedidos
    .filter((p) => p.clienteId === contacto.clienteId)
    .map((p) => ({ id: p.id, estado: p.estado, origen: p.origen, estadoCobro: p.estadoCobro, total: p.total, observaciones: p.observaciones ?? "", createdAt: p.createdAt }));
}

export async function actualizarConversacion(emprendimientoId, conversacionId, { iaActiva, notas, leida, etapa }) {
  await simularRed();
  const c = buscar(emprendimientoId, conversacionId);
  if (iaActiva !== undefined) c.iaActiva = iaActiva;
  if (notas !== undefined) c.notas = notas;
  if (leida) c.noLeidos = 0;
  if (etapa !== undefined) c.contacto.etapa = etapa;
  return { iaActiva: c.iaActiva, noLeidos: c.noLeidos, notas: c.notas };
}

export async function enviarMensaje(emprendimientoId, conversacionId, texto) {
  await simularRed();
  const c = buscar(emprendimientoId, conversacionId);
  const ultimo = ultimoDelCliente(c);
  if (!ultimo || Date.now() - new Date(ultimo.fecha) > VENTANA_MS) {
    throw new Error("WhatsApp no deja responder: pasaron más de 24 horas desde el último mensaje del cliente.");
  }
  c.mensajes.push({ id: `${c.id}-${c.mensajes.length}`, entrante: false, autor: "vos", tipo: "text", texto, estado: "sent", fecha: new Date().toISOString() });
  c.iaActiva = false; // como en el modo real: si contesta el emprendedor, la IA deja de responder en esa charla
  return { iaActiva: false };
}
