// Cómo se muestra cada valor del pedido (textos, colores e íconos). Reglas: docs/decisiones.md §1 y §3.

// Etapas: pastilla con fondo suave + texto oscuro, y en el tablero el fondo de la columna y el color de su título
// (tokens de globals.css). Las etapas no usan rojo, amarillo ni verde: esos quedan para atrasos y cobros.
export const ESTADOS = {
  recibido: {
    etiqueta: "Recibido",
    plural: "Recibidos",
    ayuda: "Pendientes de preparar",
    clases: "bg-recibido text-recibido-texto",
    columna: "bg-columna-recibido",
    titulo: "text-recibido-texto",
  },
  en_preparacion: {
    etiqueta: "En preparación",
    plural: "En preparación",
    ayuda: "Armando los pedidos",
    clases: "bg-preparacion text-preparacion-texto",
    columna: "bg-columna-preparacion",
    titulo: "text-preparacion-texto",
  },
  listo: {
    etiqueta: "Listo",
    plural: "Listos",
    ayuda: "Pendientes de entregar",
    clases: "bg-listo text-listo-texto",
    columna: "bg-columna-listo",
    titulo: "text-listo-texto",
  },
  entregado: { etiqueta: "Entregado", plural: "Entregados", ayuda: "Ciclo terminado", clases: "bg-entregado text-entregado-texto" },
  cancelado: { etiqueta: "Cancelado", plural: "Cancelados", ayuda: "No se entregaron", clases: "bg-cancelado text-cancelado-texto" },
};

// Botón de la acción que lleva al estado siguiente. Confirmar = pasar a preparación y descontar stock
// (UI Kit y #89 lo llaman "Confirmar pedido").
export const ACCION_SIGUIENTE = {
  recibido: "Confirmar pedido",
  en_preparacion: "Marcar como listo",
  listo: "Marcar como entregado",
};

// Versión corta para el botón de la tarjeta del tablero: en desktop cada columna es angosta.
export const ACCION_CORTA = {
  recibido: "Confirmar",
  en_preparacion: "Marcar listo",
  listo: "Entregar",
};

// Badges de origen (#71) y de cobro (#55), con los tonos e íconos del UI Kit (#125).
export const ORIGENES = {
  whatsapp: { etiqueta: "WhatsApp", icono: "whatsapp", tono: "exito" },
  instagram: { etiqueta: "Instagram", icono: "camara", tono: "neutro" },
  manual: { etiqueta: "Local", icono: "tienda", tono: "neutro" },
};

export const COBRO = {
  pagado: { etiqueta: "Pagado", tono: "exito", icono: "check" },
  pendiente: { etiqueta: "Pago pendiente", tono: "alerta", icono: "reloj" },
};

// Link de WhatsApp para escribirle al cliente: wa.me necesita solo dígitos.
export const linkWhatsapp = (telefono) => `https://wa.me/${telefono.replace(/\D/g, "")}`;

// Minutos que faltan para la fecha prevista (negativo si ya pasó). null si no hay fecha o el pedido ya terminó.
const ACTIVOS = ["recibido", "en_preparacion", "listo"];
export function minutosParaEntregar(pedido, ahora = new Date()) {
  if (!pedido.fechaPrevista || !ACTIVOS.includes(pedido.estado)) return null;
  return Math.round((new Date(pedido.fechaPrevista) - ahora) / 60000);
}

// Urgencia de la entrega (#115): atrasado, o "Entrega en X min" si falta menos de una hora.
// null si no hay fecha, si no es urgente o si el pedido ya terminó.
export function urgenciaDe(pedido, ahora = new Date()) {
  const minutos = minutosParaEntregar(pedido, ahora);
  if (minutos === null) return null;
  if (minutos < 0) return { tono: "error", texto: "Atrasado" };
  if (minutos <= 60) return { tono: "alerta", texto: minutos <= 1 ? "Entrega ahora" : `Entrega en ${minutos} min` };
  return null;
}

export const MODALIDADES = {
  envio: { etiqueta: "Envío a domicilio", icono: "envio" },
  retiro: { etiqueta: "Retiro en el local", icono: "tienda" },
};

// Un pedido puede no tener modalidad (ej. pedidos viejos o que entran por WhatsApp sin ese dato).
export const modalidadDe = (pedido) => MODALIDADES[pedido.modalidadEntrega] ?? { etiqueta: "Entrega a definir", icono: "envio" };

export const FALTANTES = { direccion: "Falta la dirección de entrega" };
