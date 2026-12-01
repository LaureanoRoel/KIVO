// Datos de ejemplo. Un usuario puede tener hasta 3 emprendimientos (docs/decisiones.md §4).
// Por ahora hay uno solo (DEMO); el segundo se suma cuando probemos el switch.
// Campos alineados con docs/backend/diccionario_datos.md (id, nombre, slug) + los de configuración.
export const emprendimientos = [
  {
    id: "emp-demo",
    usuarioId: "usr-demo",
    nombre: "DEMO",
    slug: "demo",
    whatsapp: "5491145678901",
    modalidadesEntrega: ["retiro", "envio"],
    logoUrl: null,
    textoSaludo: "¡Hola! Gracias por tu pedido.",
  },
];

export const MAX_EMPRENDIMIENTOS = 3;
