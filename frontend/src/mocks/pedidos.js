// Pedidos de ejemplo del emprendimiento DEMO.
// Campos del diccionario de backend (estado, origen, estadoCobro, total, createdAt, items) +
// campos que pide el MVP y backend todavía no tiene: modalidadEntrega, fechaPrevista,
// direccion y observaciones (ver docs/preguntas-abiertas.md, sección backend).
import { variantes } from "@/mocks/productos";

// Fechas relativas a hoy, para que el dashboard siempre tenga datos recientes.
function haceDias(dias, hora, minuto = 0) {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() - dias);
  fecha.setHours(hora, minuto, 0, 0);
  return fecha.toISOString();
}

// items: [varianteId, cantidad]. El precio se copia de la variante (precioUnitario histórico).
function armarPedido({ items, ...pedido }) {
  const detalle = items.map(([varianteId, cantidad]) => {
    const variante = variantes.find((v) => v.id === varianteId);
    return { varianteId, cantidad, precioUnitario: variante.precio };
  });
  const total = detalle.reduce((suma, item) => suma + item.cantidad * item.precioUnitario, 0);
  return { emprendimientoId: "emp-demo", direccion: null, observaciones: "", ...pedido, items: detalle, total };
}

export const pedidos = [
  // Hoy
  // 1060: pide una variante SIN stock → al pasarlo a preparación aparece "Stock insuficiente" (#6).
  { id: "ped-1060", numero: 1060, clienteId: "cli-diego", estado: "recibido", origen: "manual", estadoCobro: "pendiente", modalidadEntrega: "retiro", createdAt: haceDias(0, 11, 5), fechaPrevista: haceDias(0, 19), items: [["var-remera-l", 1], ["var-gorro", 1]] },
  // 1059: envío SIN dirección → "Información faltante" (#72).
  { id: "ped-1059", numero: 1059, clienteId: "cli-valentina", estado: "recibido", origen: "whatsapp", estadoCobro: "pagado", modalidadEntrega: "envio", createdAt: haceDias(0, 10, 55), fechaPrevista: haceDias(0, 20, 30), observaciones: "Tocar timbre B", items: [["var-gorro", 2], ["var-funda-13", 1]] },
  { id: "ped-1058", numero: 1058, clienteId: "cli-camila", estado: "recibido", origen: "whatsapp", estadoCobro: "pendiente", modalidadEntrega: "envio", createdAt: haceDias(0, 10, 40), fechaPrevista: haceDias(0, 18), direccion: "Av. Corrientes 1450, 3.° B", items: [["var-remera-s", 2], ["var-tote", 1]] },
  { id: "ped-1057", numero: 1057, clienteId: "cli-martin", estado: "recibido", origen: "manual", estadoCobro: "pagado", modalidadEntrega: "retiro", createdAt: haceDias(0, 10, 18), fechaPrevista: haceDias(0, 17), items: [["var-gorro", 1]] },
  { id: "ped-1056", numero: 1056, clienteId: "cli-lucia", estado: "en_preparacion", origen: "instagram", estadoCobro: "pagado", modalidadEntrega: "envio", createdAt: haceDias(0, 9, 55), fechaPrevista: haceDias(0, 16), direccion: "Thames 980", items: [["var-buzo-m", 1], ["var-funda-13", 1]] },
  { id: "ped-1055", numero: 1055, clienteId: "cli-sofia", estado: "listo", origen: "whatsapp", estadoCobro: "pendiente", modalidadEntrega: "retiro", createdAt: haceDias(0, 9, 10), fechaPrevista: haceDias(0, 14), observaciones: "Paso a retirar después de las 14 hs.", items: [["var-remera-m", 1]] },
  { id: "ped-1054", numero: 1054, clienteId: "cli-diego", estado: "entregado", origen: "manual", estadoCobro: "pagado", modalidadEntrega: "retiro", createdAt: haceDias(0, 8, 50), fechaPrevista: haceDias(0, 12), items: [["var-gorro", 2], ["var-funda-15", 1]] },
  { id: "ped-1053", numero: 1053, clienteId: "cli-valentina", estado: "entregado", origen: "whatsapp", estadoCobro: "pagado", modalidadEntrega: "envio", createdAt: haceDias(0, 8, 5), fechaPrevista: haceDias(0, 11), direccion: "Gurruchaga 2100", items: [["var-buzo-l", 1]] },
  { id: "ped-1052", numero: 1052, clienteId: null, estado: "cancelado", origen: "instagram", estadoCobro: "pendiente", modalidadEntrega: "envio", createdAt: haceDias(0, 7, 45), fechaPrevista: haceDias(0, 15), items: [["var-botella", 1]] },
  // Ayer
  { id: "ped-1051", numero: 1051, clienteId: "cli-martin", estado: "listo", origen: "manual", estadoCobro: "pagado", modalidadEntrega: "envio", createdAt: haceDias(1, 18, 30), fechaPrevista: haceDias(0, 19), direccion: "Av. Cabildo 3100", items: [["var-remera-s", 1], ["var-gorro", 1]] },
  { id: "ped-1050", numero: 1050, clienteId: "cli-lucia", estado: "entregado", origen: "whatsapp", estadoCobro: "pagado", modalidadEntrega: "retiro", createdAt: haceDias(1, 16, 20), fechaPrevista: haceDias(1, 19), items: [["var-funda-13", 2]] },
  { id: "ped-1049", numero: 1049, clienteId: "cli-camila", estado: "entregado", origen: "instagram", estadoCobro: "pendiente", modalidadEntrega: "envio", createdAt: haceDias(1, 11, 0), fechaPrevista: haceDias(1, 17), direccion: "Av. Corrientes 1450, 3.° B", items: [["var-tote", 2]] },
  // Esta semana
  { id: "ped-1048", numero: 1048, clienteId: "cli-diego", estado: "entregado", origen: "manual", estadoCobro: "pagado", modalidadEntrega: "retiro", createdAt: haceDias(3, 12, 15), fechaPrevista: haceDias(3, 18), items: [["var-buzo-m", 2]] },
  { id: "ped-1047", numero: 1047, clienteId: "cli-sofia", estado: "entregado", origen: "whatsapp", estadoCobro: "pagado", modalidadEntrega: "envio", createdAt: haceDias(4, 15, 40), fechaPrevista: haceDias(3, 12), direccion: "Honduras 4500", items: [["var-remera-m", 2], ["var-botella", 1]] },
  { id: "ped-1046", numero: 1046, clienteId: "cli-valentina", estado: "cancelado", origen: "whatsapp", estadoCobro: "pendiente", modalidadEntrega: "retiro", createdAt: haceDias(5, 10, 0), fechaPrevista: haceDias(5, 18), items: [["var-gorro", 3]] },
  // Semanas anteriores
  { id: "ped-1045", numero: 1045, clienteId: "cli-martin", estado: "entregado", origen: "manual", estadoCobro: "pagado", modalidadEntrega: "envio", createdAt: haceDias(9, 13, 0), fechaPrevista: haceDias(8, 12), direccion: "Av. Cabildo 3100", items: [["var-funda-15", 2], ["var-tote", 1]] },
  { id: "ped-1044", numero: 1044, clienteId: "cli-lucia", estado: "entregado", origen: "instagram", estadoCobro: "pagado", modalidadEntrega: "retiro", createdAt: haceDias(12, 17, 30), fechaPrevista: haceDias(12, 19), items: [["var-buzo-l", 2], ["var-remera-l", 2]] },
  { id: "ped-1043", numero: 1043, clienteId: "cli-camila", estado: "entregado", origen: "whatsapp", estadoCobro: "pagado", modalidadEntrega: "envio", createdAt: haceDias(20, 11, 45), fechaPrevista: haceDias(19, 12), direccion: "Av. Corrientes 1450, 3.° B", items: [["var-gorro", 2], ["var-botella", 2]] },
  { id: "ped-1042", numero: 1042, clienteId: "cli-diego", estado: "entregado", origen: "manual", estadoCobro: "pagado", modalidadEntrega: "retiro", createdAt: haceDias(33, 16, 0), fechaPrevista: haceDias(33, 19), items: [["var-remera-s", 3], ["var-buzo-m", 1]] },
  { id: "ped-1041", numero: 1041, clienteId: "cli-sofia", estado: "entregado", origen: "whatsapp", estadoCobro: "pagado", modalidadEntrega: "envio", createdAt: haceDias(40, 12, 30), fechaPrevista: haceDias(39, 12), direccion: "Honduras 4500", items: [["var-funda-13", 1], ["var-tote", 3]] },
].map(armarPedido);
