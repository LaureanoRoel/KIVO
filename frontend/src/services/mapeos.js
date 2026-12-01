// Traducción entre los nombres de backend (inglés, camelCase) y los del front (español).
// Así las pantallas siguen usando los mismos nombres de siempre. Ver docs/contratos.md.

// business (backend) → emprendimiento (front)
export function aEmprendimiento(business) {
  return {
    id: business.id,
    usuarioId: business.userId ?? null,
    nombre: business.name,
    slug: business.slug,
    whatsapp: business.whatsapp ?? "",
    modalidadesEntrega: business.deliveryModes ?? [],
    logoUrl: business.logoUrl ?? null,
    textoSaludo: business.greetingMessage ?? "",
  };
}

// emprendimiento (front) → body de POST /api/business
export function aBusiness(emprendimiento) {
  return {
    name: emprendimiento.nombre,
    whatsapp: emprendimiento.whatsapp,
    deliveryModes: emprendimiento.modalidadesEntrega,
    logoUrl: emprendimiento.logoUrl ?? null,
    greetingMessage: emprendimiento.textoSaludo ?? "",
  };
}

// --- Productos -----------------------------------------------------------------------------------

// productVariant (backend) → variante (front)
export function aVariante(v) {
  return {
    id: v.id,
    productoId: v.productId,
    nombreVariante: v.name,
    precio: Number(v.price),
    stockDisponible: v.stock,
    stockMinimo: v.minimumStock,
    controlaStock: v.trackStock !== false, // false = "a pedido" (no avisa ni se agota)
    sku: v.sku ?? null,
  };
}

// product (backend, con productVariants) → producto (front, sin los valores calculados)
export function aProducto(p, variantes = p.productVariants ?? []) {
  const lista = variantes.map(aVariante);
  return {
    id: p.id,
    emprendimientoId: p.businessId,
    nombre: p.name,
    descripcion: p.description ?? "",
    // URL pública de la foto en el bucket product-images (contrato, fila 7); null si no tiene.
    imagen: p.imageUrl ?? null,
    activo: p.isActive,
    // En la base no hay "tieneVariantes": un producto simple es el que tiene solo la variante "Universal".
    tieneVariantes: !(lista.length === 1 && lista[0].nombreVariante === "Universal"),
    variantes: lista,
    createdAt: p.createdAt,
  };
}

// type de stockHistory (backend) → tipo de movimiento (front, claves de TIPOS_MOVIMIENTO)
const TIPO_MOVIMIENTO_DESDE_API = {
  // Stock con el que se dio de alta la variante (migración 0011, contrato fila 11). Solo lo genera backend.
  INITIAL: "stock_inicial",
  RESTOCK: "reposicion",
  PRODUCTION: "produccion",
  RETURN: "devolución",
  LOSS: "pérdida",
  ADJUSTMENT: "ajuste_manual",
  SALE: "venta",
};

// movimiento de GET /api/products/variants/:id/stock-history → movimiento (front). quantity ya viene con signo.
export function aMovimiento(m, variante) {
  return {
    id: m.id,
    varianteId: variante.id,
    nombreVariante: variante.nombreVariante,
    cantidad: m.quantity,
    tipoMovimiento: TIPO_MOVIMIENTO_DESDE_API[m.type] ?? "ajuste_manual",
    createdAt: m.createdAt,
  };
}

// motivo del ajuste (front) → type de stockHistory (PATCH /api/products/variants/:id/stock)
export const MOTIVO_A_API = {
  reposicion: "RESTOCK",
  produccion: "PRODUCTION",
  devolucion: "RETURN",
  perdida: "LOSS",
  ajuste: "ADJUSTMENT",
};

// variantes normalizadas del formulario → body de POST /api/products
// imageUrl: la URL que devolvió Supabase al subir la foto. Al crear solo se manda si hay foto (el POST no acepta null).
export function aBodyProducto({ nombre, descripcion }, variantes, imageUrl) {
  return {
    name: nombre,
    description: descripcion,
    ...(imageUrl ? { imageUrl } : {}),
    variants: variantes.map((v) => ({
      name: v.nombreVariante,
      price: v.precio,
      stock: v.stockDisponible,
      minimumStock: v.stockMinimo,
    })),
  };
}

// --- Clientes ------------------------------------------------------------------------------------

// client (backend) → cliente (front). El teléfono viene solo con dígitos y se muestra así (docs/contratos.md).
export function aCliente(c) {
  return { id: c.id, nombre: c.name, telefono: c.phoneNumber, direccion: c.address ?? "", notas: c.notes ?? "" };
}

// cliente (front, teléfono ya en dígitos) → body de POST /api/clients y PATCH /api/clients/:id.
// direccion y notas son opcionales: si vienen, un texto vacío se manda como null (así backend los borra).
export function aBodyCliente({ nombre, telefono, direccion, notas }) {
  const body = { name: nombre.trim(), phoneNumber: telefono };
  if (direccion !== undefined) body.address = direccion.trim() || null;
  if (notas !== undefined) body.notes = notas.trim() || null;
  return body;
}

// lowStockAlert de PATCH /orders/:id/confirm → [{ varianteId, nombre, stock, stockMinimo }].
// Acepta el formato acordado (camelCase, contrato fila 17) y el que sale hoy de la base (snake_case).
export function aAlertasStock(lista) {
  return (Array.isArray(lista) ? lista : []).map((alerta) => ({
    varianteId: alerta.variantId ?? alerta.product_variant_id,
    nombre: alerta.name ?? alerta.variant_name ?? "",
    stock: alerta.stock ?? alerta.stock_actual,
    stockMinimo: alerta.minimumStock ?? alerta.stock_minimo,
  }));
}

// --- Pedidos -------------------------------------------------------------------------------------

export const ESTADO_DESDE_API = {
  PENDING: "recibido",
  IN_PROGRESS: "en_preparacion",
  COMPLETED: "listo",
  DELIVERED: "entregado",
  CANCELLED: "cancelado",
};
const ORIGEN_DESDE_API = { WEB: "manual", WHATSAPP: "whatsapp", INSTAGRAM: "instagram" };
export const ORIGEN_A_API = { manual: "WEB", whatsapp: "WHATSAPP", instagram: "INSTAGRAM" };
export const COBRO_A_API = { pendiente: "PENDING", pagado: "PAID" };

// Datos de entrega (front) → body de POST /api/orders y PATCH /api/orders/:id. Solo los que vienen en
// `datos` (el PATCH completa algunos y deja el resto como está); un texto vacío se manda como null.
const CAMPOS_ENTREGA = { modalidadEntrega: "deliveryMode", fechaPrevista: "expectedDate", direccion: "address", observaciones: "notes" };
export function aBodyEntrega(datos) {
  return Object.fromEntries(
    Object.entries(CAMPOS_ENTREGA)
      .filter(([campo]) => campo in datos)
      .map(([campo, campoApi]) => [campoApi, datos[campo] || null]),
  );
}

// order (backend, con clients y orderDetail) → pedido (front).
// nombres: { [varianteId]: { productoId, producto, variante, stockDisponible, controlaStock } } para los ítems.
export function aPedido(o, nombres = {}) {
  const items = (o.orderDetail ?? []).map((d) => {
    const info = nombres[d.productVariantId] ?? {};
    const precioUnitario = Number(d.unitPrice);
    return {
      varianteId: d.productVariantId,
      cantidad: d.quantity,
      precioUnitario,
      subtotal: precioUnitario * d.quantity,
      productoId: info.productoId ?? null,
      producto: info.producto ?? d.productVariants?.name ?? "Producto",
      variante: info.variante ?? null,
      stockDisponible: info.stockDisponible ?? 0,
      controlaStock: info.controlaStock ?? true,
    };
  });
  return {
    id: o.id,
    numero: o.orderNumber,
    emprendimientoId: o.businessId,
    clienteId: o.clientsId ?? null,
    cliente: o.clients ? { nombre: o.clients.name, telefono: o.clients.phoneNumber } : null,
    estado: ESTADO_DESDE_API[o.status] ?? "recibido",
    origen: ORIGEN_DESDE_API[o.origin] ?? "manual",
    estadoCobro: o.purchaseStatus === "PAID" ? "pagado" : "pendiente",
    modalidadEntrega: o.deliveryMode ?? null,
    fechaPrevista: o.expectedDate ?? null,
    direccion: o.address ?? null,
    observaciones: o.notes ?? "",
    total: Number(o.total),
    createdAt: o.createdAt,
    items,
    unidades: items.reduce((suma, i) => suma + i.cantidad, 0),
    // GET /orders todavía no trae el historial (orderStatusLogs): mostramos cuándo se recibió.
    historial: [{ tipo: "estado", estado: "recibido", fecha: o.createdAt }],
  };
}

// --- Asistente IA (POST /api/assistant, #216) ----------------------------------------------------------

// Pedido de obtenerPedidos (con clients y orderDetail → productVariants → products) → lo que muestra la tarjeta.
// La variante "Universal" es la de un producto simple: no se nombra.
function pedidoDelAsistente(o) {
  return {
    id: o.id,
    numero: o.orderNumber,
    cliente: o.clients ? { nombre: o.clients.name, telefono: o.clients.phoneNumber } : null,
    estado: ESTADO_DESDE_API[o.status] ?? "recibido",
    estadoCobro: o.purchaseStatus === "PAID" ? "pagado" : "pendiente",
    total: Number(o.total),
    createdAt: o.createdAt,
    fechaPrevista: o.expectedDate ?? null,
    items: (o.orderDetail ?? []).map((d) => {
      const variante = d.productVariants?.name ?? null;
      return {
        producto: d.productVariants?.products?.name ?? variante ?? "Producto",
        variante: variante === "Universal" || !d.productVariants?.products ? null : variante,
        cantidad: d.quantity,
      };
    }),
  };
}

// Las herramientas que el front sabe mostrar como tarjetas: su data pasa a la forma de siempre del front.
const DATOS_DEL_ASISTENTE = {
  obtenerProductos: (data) => ({ productos: data.map((p) => aProducto(p)) }),
  obtenerClientes: (data) => ({ clientes: data.map(aCliente) }),
  obtenerPedidos: (data) => ({ pedidos: data.map(pedidoDelAsistente) }),
};

// Respuesta del asistente → respuesta (front). Dos formas (contrato del asistente):
// - { type: "message", message } → { tipo: "mensaje", texto }
// - { type: "data", results: [{ function, message, data }] } → { tipo: "datos", resultados: [{ funcion, texto, … }] },
//   con productos, clientes o pedidos si es una herramienta conocida. De una nueva queda el texto (message).
// null si no tiene ninguna de las dos formas.
export function aRespuestaAsistente(r) {
  if (r?.type === "message") return { tipo: "mensaje", texto: r.message ?? "" };
  if (r?.type !== "data" || !Array.isArray(r.results)) return null;
  return {
    tipo: "datos",
    resultados: r.results.map((resultado) => {
      const base = { funcion: resultado.function, texto: resultado.message ?? "" };
      const traducir = DATOS_DEL_ASISTENTE[resultado.function];
      if (!traducir || !Array.isArray(resultado.data)) return base;
      try {
        return { ...base, ...traducir(resultado.data) };
      } catch {
        return base; // data con otra forma: se muestra el texto de backend
      }
    }),
  };
}

// --- Bandeja de WhatsApp (/api/inbox, rama de backend feature/backend-bandeja-whatsapp-ia) -------------

// Etapa del contacto (contacts.stage), como un embudo de ventas.
const ETAPA_CONTACTO_DESDE_API = { NUEVO: "nuevo", EN_CONVERSACION: "en_conversacion", INTERESADO: "interesado", CLIENTE: "cliente", PERDIDO: "perdido" };
export const ETAPA_CONTACTO_A_API = Object.fromEntries(Object.entries(ETAPA_CONTACTO_DESDE_API).map(([api, front]) => [front, api]));
// Quién escribió: el cliente, la IA (respuestas automáticas) o el emprendedor desde la bandeja.
const AUTOR_DESDE_API = { customer: "cliente", ai: "ia", owner: "vos", business: "vos" };

// message → mensaje (front)
export function aMensaje(m) {
  const entrante = m.direction === "INBOUND";
  return {
    id: m.id ?? null,
    entrante,
    autor: AUTOR_DESDE_API[m.sender] ?? (entrante ? "cliente" : "vos"),
    tipo: m.type ?? "text",
    texto: m.body ?? "",
    estado: m.status ? String(m.status).toLowerCase() : null,
    fecha: m.createdAt,
  };
}

// conversation (con contact y lastMessage) → conversación (front)
export function aConversacion(c) {
  return {
    id: c.id,
    iaActiva: c.aiEnabled === true,
    noLeidos: c.unreadCount ?? 0,
    notas: c.notes ?? "",
    ultimoMensajeEn: c.lastMessageAt ?? null,
    ultimoDelClienteEn: c.lastInboundAt ?? null,
    contacto: {
      id: c.contact?.id ?? null,
      nombre: c.contact?.name ?? "",
      telefono: c.contact?.phoneNumber ?? "",
      etapa: ETAPA_CONTACTO_DESDE_API[c.contact?.stage] ?? "nuevo",
      clienteId: c.contact?.clientId ?? null,
    },
    ultimoMensaje: c.lastMessage ? aMensaje(c.lastMessage) : null,
  };
}

// order de GET /conversations/:id/orders (sin número de pedido) → pedido de la ficha
export function aPedidoDeConversacion(o) {
  return {
    id: o.id,
    estado: ESTADO_DESDE_API[o.status] ?? "recibido",
    origen: ORIGEN_DESDE_API[o.origin] ?? "manual",
    estadoCobro: o.purchaseStatus === "PAID" ? "pagado" : "pendiente",
    total: Number(o.total),
    observaciones: o.notes ?? "",
    createdAt: o.createdAt,
  };
}

// cambios (front) → body del PATCH /conversations/:id. Solo lo que se cambia.
export function aBodyConversacion({ iaActiva, notas, leida, etapa }) {
  const body = {};
  if (iaActiva !== undefined) body.aiEnabled = iaActiva;
  if (notas !== undefined) body.notes = notas;
  if (leida) body.read = true;
  if (etapa !== undefined) body.stage = ETAPA_CONTACTO_A_API[etapa];
  return body;
}
