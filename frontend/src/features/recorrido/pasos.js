// Pasos del recorrido guiado (onboarding). Recorre la app en el orden en que se usa: el Inicio, el menú, cargar
// productos, tomar un pedido, seguirlo por etapas hasta cobrarlo y entregarlo, clientes, calendario, estadísticas,
// avisos, la cuenta y, al final, dónde está "Ayuda" para volver a verlo.
//
// Cada paso:
// - area: la pastilla de color de arriba de la tarjeta (AREAS), con los colores de cada sección de la app.
// - ruta: la pantalla donde pasa. Sin ruta, se queda en la que está (la campana o el perfil están en todas).
// - objetivo: lo que se enmarca, con el atributo data-recorrido. Si es una lista, el primero manda y los demás son
//   el plan B (ej. el catálogo vacío no tiene tarjetas de productos). Si no aparece nada, la tarjeta va centrada.
//   El mismo nombre puede estar en la versión de escritorio y en la de celular: se enmarca la que se ve.
// - lado: dónde va la tarjeta si entra (la barra lateral la quiere a la derecha). Si no, se busca el mejor lugar.
// - solo: "escritorio" o "movil", para lo que existe en una sola de las dos (la barra lateral es de escritorio).
// - titulo y texto: un texto, o { escritorio, movil } cuando cambia dónde está cada cosa.
// - ilustracion: un dibujito chico con los colores de la app (ver Ilustracion.jsx).

export const AREAS = {
  recorrido: { etiqueta: "Recorrido", clases: "bg-primario-suave text-texto" },
  inicio: { etiqueta: "Inicio", clases: "bg-rosa-claro text-rosa-texto" },
  menu: { etiqueta: "Menú", clases: "bg-primario-suave text-texto" },
  catalogo: { etiqueta: "Mi catálogo", clases: "bg-acento-suave text-rosa-chip-texto" },
  pedidos: { etiqueta: "Pedidos", clases: "bg-recibido text-recibido-texto" },
  clientes: { etiqueta: "Clientes", clases: "bg-lila text-lila-texto" },
  calendario: { etiqueta: "Calendario", clases: "bg-menta text-menta-texto" },
  estadisticas: { etiqueta: "Estadísticas", clases: "bg-rosa-claro text-rosa-texto" },
  avisos: { etiqueta: "Avisos", clases: "bg-primario-suave text-texto" },
  conectar: { etiqueta: "Conectá con tus clientes", clases: "bg-preparacion text-preparacion-texto" },
  cuenta: { etiqueta: "Tu cuenta", clases: "bg-primario-suave text-texto" },
};

export const PASOS = [
  {
    id: "bienvenida",
    area: "recorrido",
    titulo: "¡Hola, {nombre}! Te mostramos cómo funciona",
    texto: "En unos pasos vas a ver cómo cargar tus productos, tomar pedidos y seguirlos hasta que los entregás y cobrás. Lleva un par de minutos.",
    ilustracion: "secciones",
  },
  {
    id: "inicio",
    area: "inicio",
    ruta: "/dashboard",
    objetivo: '[data-recorrido="inicio-ventas"]',
    titulo: "Tu negocio de un vistazo",
    texto: "En el Inicio ves las ventas de la semana y lo que falta cobrar, los pedidos nuevos y las entregas que vienen.",
  },
  {
    id: "menu",
    area: "menu",
    ruta: "/dashboard",
    objetivo: '[data-recorrido="menu"]',
    lado: "derecha",
    titulo: "Todo a mano",
    texto: {
      escritorio: "Con este menú vas a cada sección: tus pedidos, el catálogo, los clientes, el calendario y las estadísticas.",
      movil: "Con esta barra vas a cada sección. Arriba tenés WhatsApp, tus clientes y los avisos.",
    },
  },
  {
    id: "catalogo",
    area: "catalogo",
    ruta: "/catalogo",
    objetivo: '[data-recorrido="crear-producto"]',
    titulo: "Primero, cargá lo que vendés",
    texto: "Sumá cada producto con su foto, su precio y su stock. Si viene en talles o colores, cada variante lleva su propio stock.",
  },
  {
    id: "stock",
    area: "catalogo",
    ruta: "/catalogo",
    objetivo: ['[data-recorrido="producto"]', '[data-recorrido="crear-producto"]'],
    titulo: "Tu stock, siempre al día",
    texto: "Cada producto muestra cuánto te queda. Al confirmar un pedido se descuenta solo, y te avisamos cuando algo se está por terminar.",
    ilustracion: "stock",
  },
  {
    // En el celular y la tablet el pedido se carga con el botón rosa flotante (en escritorio está en cada pantalla).
    id: "boton-nuevo-pedido",
    area: "pedidos",
    solo: "movil",
    ruta: "/catalogo",
    objetivo: '[data-recorrido="boton-nuevo-pedido"]',
    titulo: "Un pedido nuevo, a un toque",
    texto: "Cuando alguien te compra, tocá este botón rosa. Lo tenés en casi todas las pantallas.",
  },
  {
    id: "nuevo-pedido",
    area: "pedidos",
    ruta: "/pedidos/nuevo",
    objetivo: ['[data-recorrido="pedido-cliente"]', '[data-recorrido="nuevo-pedido"]'],
    titulo: "Cuando te compran, cargá el pedido",
    texto: "Elegí el cliente, sumá productos del catálogo, indicá si lo retira o se lo enviás y si ya te pagó. Al guardarlo, queda en Recibidos.",
    ilustracion: "pasos-pedido",
  },
  {
    id: "etapas",
    area: "pedidos",
    ruta: "/pedidos",
    objetivo: ['[data-recorrido="columna-recibido"]', '[data-recorrido="etapas"]', '[data-recorrido="tablero"]'],
    lado: "derecha",
    titulo: "Seguí cada pedido por etapas",
    texto: "Con el botón de cada pedido lo pasás a la etapa siguiente: al confirmarlo se descuenta el stock, después lo marcás listo y al final lo entregás. Tocá un pedido para ver todo el detalle.",
    ilustracion: "etapas",
  },
  {
    id: "cobros",
    area: "pedidos",
    ruta: "/pedidos",
    objetivo: '[data-recorrido="resumen-pedidos"]',
    titulo: "Sabé cuánto te falta cobrar",
    texto: "Arriba ves cuánto vendiste y cuánto falta cobrar. Cada pedido muestra si ya está pagado, y al entregarlo podés cobrarlo en el mismo paso.",
    ilustracion: "cobro",
  },
  {
    id: "clientes",
    area: "clientes",
    ruta: "/clientes",
    objetivo: '[data-recorrido="clientes"]',
    titulo: "Tus clientes, en un solo lugar",
    texto: {
      escritorio:
        "Se guardan al cargar un pedido con un cliente nuevo, con su WhatsApp y su dirección. Ves cuántos pedidos te hizo cada uno, si te debe algo y tus notas.",
      movil:
        "Se guardan al cargar un pedido con un cliente nuevo, con su WhatsApp y su dirección. Ves cuántos pedidos te hizo cada uno, si te debe algo y tus notas. Están en el ícono de arriba.",
    },
  },
  {
    id: "calendario",
    area: "calendario",
    ruta: "/calendario",
    objetivo: '[data-recorrido="calendario"]',
    titulo: "Tus entregas, día por día",
    texto: {
      escritorio: "Cada día muestra los pedidos para entregar, con el color de su etapa. Tocá un día para ver sus pedidos y pasalos a Google Calendar.",
      movil:
        "Cada día muestra cuántos pedidos hay para entregar. Tocá un día para ver sus pedidos y pasalos a Google Calendar. Llegás desde el calendario del Inicio.",
    },
  },
  {
    id: "estadisticas",
    area: "estadisticas",
    ruta: "/reportes",
    objetivo: '[data-recorrido="estadisticas"]',
    titulo: "Mirá cómo te va",
    texto: {
      escritorio: "Elegí un período y mirá tus ventas, los cobros, los productos que más salen y lo que conviene reponer.",
      movil: "Elegí un período y mirá tus ventas, los cobros, los productos que más salen y lo que conviene reponer. Llegás tocando las ventas del Inicio.",
    },
  },
  {
    id: "avisos",
    area: "avisos",
    objetivo: '[data-recorrido="campana"]',
    titulo: "Te avisamos lo importante",
    texto: "En la campanita ves los pedidos nuevos y los productos con poco stock o sin stock.",
  },
  {
    id: "conectar",
    area: "conectar",
    solo: "escritorio",
    objetivo: '[data-recorrido="conectar"]',
    lado: "derecha",
    titulo: "Conectá con tus clientes",
    texto: "En WhatsApp ves las charlas con tus clientes: la IA arma los pedidos y contesta, y vos podés escribir cuando quieras. Al Asistente IA preguntale por tus ventas, stock o clientes.",
  },
  {
    id: "cuenta",
    area: "cuenta",
    objetivo: '[data-recorrido="cuenta"]',
    titulo: "Tus emprendimientos",
    texto: {
      escritorio: "Desde tu perfil cambiás de emprendimiento (podés tener hasta 3), sumás uno nuevo, entrás a Configuración o cerrás sesión.",
      movil: "Tocando el nombre de tu emprendimiento cambiás a otro (podés tener hasta 3) o sumás uno nuevo.",
    },
  },
  {
    id: "configuracion",
    area: "cuenta",
    ruta: "/configuracion",
    objetivo: '[data-recorrido="configuracion"]',
    titulo: "Los datos de tu emprendimiento",
    texto: "Nombre, logo, WhatsApp, cómo entregás y el saludo de tus mensajes. Tus clientes ven estos datos: conviene tenerlos al día.",
  },
  {
    id: "ayuda",
    area: "recorrido",
    ruta: "/configuracion",
    objetivo: '[data-recorrido="ayuda"]',
    lado: "derecha",
    titulo: "¡Listo! Ya conocés lo principal",
    texto: {
      escritorio: "Si querés repasar algo, tocá Ayuda y mirá este recorrido de nuevo cuando quieras.",
      movil: "Si querés repasar algo, tocá Ayuda acá en Ajustes y mirá este recorrido de nuevo cuando quieras.",
    },
  },
];

// El texto que corresponde a la pantalla (escritorio o celular), con el nombre de la persona.
export function textoDe(valor, { esEscritorio, nombre }) {
  const texto = typeof valor === "string" ? valor : esEscritorio ? valor.escritorio : valor.movil;
  return texto.replace("{nombre}", nombre);
}
