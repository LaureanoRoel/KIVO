// "¡Pedido creado!" (nuevo diseño): textos para compartir el pedido con el cliente, sin backend.
import { COBRO, linkWhatsapp, modalidadDe } from "@/features/pedidos/presentacion";
import { formatearDia, formatearFechaHora, formatearHora, formatearMoneda } from "@/lib/formato";

// Un renglón por producto, con sus variantes juntas: "Remera básica × 2 · Blanca M + Negra L".
export function renglonesDelPedido(items) {
  const porProducto = new Map();
  for (const item of items) {
    const grupo = porProducto.get(item.producto) ?? { cantidad: 0, variantes: [] };
    grupo.cantidad += item.cantidad;
    if (item.variante) grupo.variantes.push(item.variante);
    porProducto.set(item.producto, grupo);
  }
  return [...porProducto].map(
    ([producto, { cantidad, variantes }]) => `${producto}${cantidad > 1 ? ` × ${cantidad}` : ""}${variantes.length ? ` · ${variantes.join(" + ")}` : ""}`,
  );
}

// "Retiro en el local · Hoy, 18:00": para la pantalla, justo después de crearlo.
export function entregaCorta(pedido) {
  const { etiqueta } = modalidadDe(pedido);
  return pedido.fechaPrevista ? `${etiqueta} · ${formatearDia(pedido.fechaPrevista)}, ${formatearHora(pedido.fechaPrevista)}` : etiqueta;
}

// El resumen que recibe el cliente. La fecha va completa ("27 de noviembre de 2026"), no "Hoy": el mensaje se
// puede mandar otro día.
export function resumenParaCompartir(pedido, nombreEmprendimiento) {
  const nombre = pedido.cliente?.nombre?.trim().split(/\s+/)[0];
  const entrega = [
    modalidadDe(pedido).etiqueta,
    pedido.fechaPrevista && formatearFechaHora(pedido.fechaPrevista),
    pedido.modalidadEntrega === "envio" && pedido.direccion,
  ].filter(Boolean);
  return [
    `${nombre ? `¡Hola, ${nombre}!` : "¡Hola!"} Te paso el resumen de tu pedido #${pedido.numero}${nombreEmprendimiento ? ` en ${nombreEmprendimiento}` : ""}:`,
    "",
    ...pedido.items.map((i) => `• ${i.cantidad} × ${i.producto}${i.variante ? ` (${i.variante})` : ""}: ${formatearMoneda(i.subtotal)}`),
    "",
    `Total: ${formatearMoneda(pedido.total)} · ${COBRO[pedido.estadoCobro].etiqueta}`,
    entrega.join(" · "),
    "",
    "¡Gracias por tu compra!",
  ].join("\n");
}

// WhatsApp del cliente con el resumen escrito. Sin teléfono, WhatsApp deja elegir el chat.
export function whatsappConResumen(telefono, texto) {
  const base = telefono ? linkWhatsapp(telefono) : "https://wa.me/";
  return `${base}?text=${encodeURIComponent(texto)}`;
}

// El correo se abre sin destinatario: lo elige quien lo manda (todavía no guardamos el email del cliente).
export function mailConResumen(pedido, nombreEmprendimiento, texto) {
  const asunto = `Tu pedido #${pedido.numero}${nombreEmprendimiento ? ` en ${nombreEmprendimiento}` : ""}`;
  return `mailto:?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(texto.replace(/\n/g, "\r\n"))}`;
}
