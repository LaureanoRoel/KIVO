// Agenda de pedidos por día, para el Calendario y "Tu calendario" del Inicio (diseños de Yamila, 2026-11-23).
// Agrupa por la fecha prevista de entrega o retiro, en la hora local de quien mira. Funciones puras.

export const sumarDias = (fecha, dias) => new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + dias);

// "2026-11-23": la clave de un día (sin hora), para agrupar y comparar.
export const claveDia = (fecha) =>
  `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}`;

export function desdeClave(clave) {
  const [anio, mes, dia] = clave.split("-").map(Number);
  return new Date(anio, mes - 1, dia);
}

// Pedidos con fecha prevista (sin los cancelados), agrupados por día y ordenados por hora.
export function pedidosPorDia(pedidos) {
  const porDia = new Map();
  for (const pedido of pedidos) {
    if (!pedido.fechaPrevista || pedido.estado === "cancelado") continue;
    const clave = claveDia(new Date(pedido.fechaPrevista));
    porDia.set(clave, [...(porDia.get(clave) ?? []), pedido]);
  }
  for (const lista of porDia.values()) lista.sort((a, b) => new Date(a.fechaPrevista) - new Date(b.fechaPrevista));
  return porDia;
}

// El puntito de cada día dice cómo está: con texto al lado en la leyenda, no solo con color (WCAG 1.4.1).
export const NIVELES_DIA = {
  atrasado: { etiqueta: "Atrasado", punto: "bg-error" },
  pendiente: { etiqueta: "Por entregar", punto: "bg-alerta" },
  entregado: { etiqueta: "Entregado", punto: "bg-exito" },
};

// "atrasado" si hay algo sin entregar con la hora ya pasada; "pendiente" si queda algo por entregar; si no,
// "entregado".
export function nivelDelDia(lista, ahora = new Date()) {
  const sinEntregar = lista.filter((p) => p.estado !== "entregado");
  if (sinEntregar.length === 0) return "entregado";
  return sinEntregar.some((p) => new Date(p.fechaPrevista) < ahora) ? "atrasado" : "pendiente";
}

// Entrega (envío) o retiro, como en los filtros del diseño. Sin modalidad cuenta como entrega.
export const tipoDe = (pedido) => (pedido.modalidadEntrega === "retiro" ? "retiro" : "entrega");

// Semanas del mes para la grilla, de domingo a sábado (como el diseño y los almanaques de acá). Incluye los días
// del mes anterior y del siguiente que completan la primera y la última semana.
export function semanasDelMes(anio, mes) {
  const primero = new Date(anio, mes, 1);
  const ultimo = new Date(anio, mes + 1, 0);
  const semanas = [];
  for (let domingo = sumarDias(primero, -primero.getDay()); domingo <= ultimo; domingo = sumarDias(domingo, 7)) {
    semanas.push(Array.from({ length: 7 }, (_, dia) => sumarDias(domingo, dia)));
  }
  return semanas;
}

// "Noviembre 2026"
export function nombreDelMes(fecha) {
  const mes = fecha.toLocaleDateString("es-AR", { month: "long" });
  return `${mes.charAt(0).toUpperCase()}${mes.slice(1)} ${fecha.getFullYear()}`;
}

// "Lunes 23 de noviembre"
export function nombreDelDia(fecha) {
  const texto = fecha.toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" }).replace(",", "");
  return `${texto.charAt(0).toUpperCase()}${texto.slice(1)}`;
}
