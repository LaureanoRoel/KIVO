// Pasar pedidos a un calendario, sin librerías ni backend:
// - linkGoogleCalendar: abre Google Calendar con el evento ya armado; la persona lo revisa y lo guarda.
// - descargarIcs: un archivo .ics con varios pedidos, que importan Google Calendar, Apple y Outlook.
// Los pedidos tienen solo la hora prevista, así que cada evento dura una hora.
import { formatearMoneda } from "@/lib/formato";

const DURACION_MS = 60 * 60 * 1000;

// 2026-11-23T18:00:00.000Z → 20261123T180000Z (formato de fecha de Google Calendar y de los .ics)
const enUtc = (fecha) => fecha.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

// origen: la dirección de la app (ej. https://gestor.app), para dejar el link al pedido en la descripción.
function evento(pedido, origen) {
  const inicio = new Date(pedido.fechaPrevista);
  const esRetiro = pedido.modalidadEntrega === "retiro";
  const cliente = pedido.cliente?.nombre ?? "Cliente";
  const productos = pedido.items.map((i) => `${i.cantidad}× ${i.producto}${i.variante ? ` (${i.variante})` : ""}`).join("\n");
  return {
    inicio,
    fin: new Date(inicio.getTime() + DURACION_MS),
    titulo: `${esRetiro ? "Retiro" : "Entrega"}: pedido #${pedido.numero} · ${cliente}`,
    detalle: [
      productos,
      `Total: ${formatearMoneda(pedido.total)} · ${pedido.estadoCobro === "pagado" ? "Pagado" : "Pago pendiente"}`,
      pedido.cliente?.telefono && `WhatsApp: ${pedido.cliente.telefono}`,
      pedido.observaciones && `Observaciones: ${pedido.observaciones}`,
      origen && `Ver en Kivo: ${origen}/pedidos?pedido=${pedido.id}`,
    ]
      .filter(Boolean)
      .join("\n"),
    lugar: esRetiro ? "Retiro en el local" : (pedido.direccion ?? ""),
  };
}

export function linkGoogleCalendar(pedido, origen) {
  const { inicio, fin, titulo, detalle, lugar } = evento(pedido, origen);
  const parametros = new URLSearchParams({ action: "TEMPLATE", text: titulo, dates: `${enUtc(inicio)}/${enUtc(fin)}`, details: detalle, location: lugar });
  // URLSearchParams pone "+" en los espacios; %20 es más seguro (un "+" escrito de verdad ya viaja como %2B).
  return `https://calendar.google.com/calendar/render?${parametros.toString().replace(/\+/g, "%20")}`;
}

// Texto de un .ics (RFC 5545): comas, punto y coma y saltos de línea van escapados.
const escapar = (texto) => texto.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

// Las líneas de un .ics miden hasta 75 bytes: las largas siguen abajo, empezando con un espacio.
function plegar(linea) {
  const codificador = new TextEncoder();
  if (codificador.encode(linea).length <= 75) return linea;
  const partes = [];
  let actual = "";
  let bytes = 0;
  for (const caracter of linea) {
    const tamano = codificador.encode(caracter).length;
    if (bytes + tamano > (partes.length ? 74 : 75)) {
      partes.push(actual);
      actual = "";
      bytes = 0;
    }
    actual += caracter;
    bytes += tamano;
  }
  partes.push(actual);
  return partes.join("\r\n ");
}

export function archivoIcs(pedidos, origen, ahora = new Date()) {
  const lineas = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Kivo//Agenda//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Kivo"];
  for (const pedido of pedidos) {
    const { inicio, fin, titulo, detalle, lugar } = evento(pedido, origen);
    lineas.push(
      "BEGIN:VEVENT",
      // Siempre el mismo UID por pedido: si se vuelve a importar, el calendario lo reconoce y no lo duplica.
      `UID:pedido-${pedido.id}@gestor-pedidos`,
      `DTSTAMP:${enUtc(ahora)}`,
      `DTSTART:${enUtc(inicio)}`,
      `DTEND:${enUtc(fin)}`,
      `SUMMARY:${escapar(titulo)}`,
      `DESCRIPTION:${escapar(detalle)}`,
      ...(lugar ? [`LOCATION:${escapar(lugar)}`] : []),
      "END:VEVENT",
    );
  }
  lineas.push("END:VCALENDAR");
  return `${lineas.map(plegar).join("\r\n")}\r\n`;
}

export function descargarIcs(pedidos, origen) {
  const blob = new Blob([archivoIcs(pedidos, origen)], { type: "text/calendar;charset=utf-8" });
  const enlace = document.createElement("a");
  enlace.href = URL.createObjectURL(blob);
  enlace.download = "pedidos-gestor-pedidos.ics";
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
}
