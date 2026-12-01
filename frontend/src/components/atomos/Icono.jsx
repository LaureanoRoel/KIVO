// Íconos SVG propios (sin librerías). Trazo de 24x24 que toma el color del texto (currentColor).
// Uso: <Icono nombre="campana" className="size-6" />
const trazos = {
  inicio: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  pedidos: "M9 3h6v3H9z M7 4.5H5V21h14V4.5h-2 M8 11h8 M8 15h5",
  catalogo: "M3 7l9-4 9 4-9 4-9-4z M3 7v10l9 4 9-4V7 M12 11v10",
  perfil: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M4 21c0-4 3.6-6 8-6s8 2 8 6",
  campana: "M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z M10 21h4",
  tienda: "M3 9l2-5h14l2 5 M3 9h18 M5 9v11h14V9 M10 20v-5h4v5",
  cambiar: "M8 9l4-4 4 4 M8 15l4 4 4-4",
  chevronAbajo: "M6 9l6 6 6-6",
  mas: "M12 5v14 M5 12h14",
  flechaDerecha: "M5 12h14 M13 6l6 6-6 6",
  flechaIzquierda: "M19 12H5 M11 6l-6 6 6 6",
  alerta: "M12 3 2 20h20z M12 10v4 M12 17v.01",
  resumen: "M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z",
  clientes: "M12 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M3 20c0-3 2.7-5 6-5s6 2 6 5 M16 5a3 3 0 0 1 0 6 M18 15c2 .6 3 2.3 3 5",
  reportes: "M5 20v-8 M12 20V5 M19 20v-5 M3 20h18",
  configuracion:
    "M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M12 2v3 M12 19v3 M2 12h3 M19 12h3 M4.9 4.9 7 7 M17 17l2.1 2.1 M4.9 19.1 7 17 M17 7l2.1-2.1",
  salir: "M15 4h4v16h-4 M10 8l-4 4 4 4 M6 12h10",
  check: "M5 12l5 5 9-10",
  cerrar: "M6 6l12 12 M18 6 6 18",
  mensaje: "M4 5h16v11H9l-5 4z",
  camara: "M4 4h16v16H4z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z M17 7h.01",
  reloj: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M12 7v5l3 2",
  envio: "M3 6h11v10H3z M14 10h4l3 3v3h-7 M7 18.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z M19 18.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z",
  telefono: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z",
  pago: "M3 6h18v12H3z M3 10h18 M7 15h3",
  // Del UI Kit (#125), dibujados acá como SVG propios (sin librería de íconos).
  whatsapp:
    "M12 3a9 9 0 0 0-7.7 13.6L3 21l4.5-1.2A9 9 0 1 0 12 3z M9 8.2c-.4 0-.9.5-.9 1.2 0 2.9 3 6.4 6.5 6.4.8 0 1.3-.6 1.3-1l-.1-.6-1.8-.8-.8.9a5 5 0 0 1-2.5-2.5l.8-.9-.7-1.8z",
  imagen: "M4 5h16v14H4z M4 16l5-5 4 4 2-2 5 5 M15.5 9.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z",
  editar: "M4 20h4L19 9l-4-4L4 16z M14 6l4 4",
  menos: "M5 12h14",
  prohibido: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M5.6 5.6l12.8 12.8",
  // Inicio (#132): "Pedidos en curso" y el buscador de pedidos.
  bolsa: "M6 3h12l2 4v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7z M4 7h16 M16 11a4 4 0 0 1-8 0",
  buscar: "M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0z M15.5 15.5 20 20",
  // Reportes (#133): selector de período.
  calendario: "M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4",
  // Configuración inicial: lugar libre para otro emprendimiento (caja con un +).
  cajaMas: "M3 7l9-4 9 4-9 4-9-4z M3 7v10l9 4 3-1.3 M12 11v10 M21 7v5 M18 15v6 M15 18h6",
  // "¡Pedido creado!": copiar el resumen, mandarlo por mail y el link de seguimiento.
  copiar: "M9 9h11v11H9z M15 9V4H4v11h5",
  correo: "M3 6h18v12H3z M3 7l9 6 9-6",
  enlace: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  // Asistente IA (barra lateral y su pantalla): dos destellos.
  chispas: "M11 3.5l1.9 5.1 5.1 1.9-5.1 1.9-1.9 5.1-1.9-5.1-5.1-1.9 5.1-1.9z M18.5 14.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z",
  // Asistente IA: mandar la pregunta.
  enviar: "M4 12l16-8-6 16-2.5-6.5z M11.5 13.5L20 4",
  // "Ayuda" (vuelve a abrir el recorrido guiado): signo de pregunta en un círculo.
  ayuda: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M9.5 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.4v.5 M12 17h.01",
  // Pantalla del Asistente IA (nuevo diseño): un destello de lados curvos, una cruz chica arriba y un punto abajo.
  destello: "M11 4Q11.6 10.4 18 11Q11.6 11.6 11 18Q10.4 11.6 4 11Q10.4 10.4 11 4z M19 2.5v4 M17 4.5h4 M4.5 19.5h.01",
  // Aviso de privacidad del asistente: un candado.
  candado: "M7 11V8a5 5 0 0 1 10 0v3 M5 11h14v10H5z M12 15v2",
  // Menú de la barra lateral (nuevo diseño). Los de antes (inicio, pedidos, catalogo…) siguen en el celular y en
  // el resto de la app.
  cuadros:
    "M5.5 4h3.5a1.5 1.5 0 0 1 1.5 1.5v3.5a1.5 1.5 0 0 1-1.5 1.5H5.5A1.5 1.5 0 0 1 4 9V5.5A1.5 1.5 0 0 1 5.5 4z M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9a1.5 1.5 0 0 1-1.5 1.5H15A1.5 1.5 0 0 1 13.5 9V5.5A1.5 1.5 0 0 1 15 4z M5.5 13.5h3.5a1.5 1.5 0 0 1 1.5 1.5v3.5A1.5 1.5 0 0 1 9 20H5.5A1.5 1.5 0 0 1 4 18.5V15a1.5 1.5 0 0 1 1.5-1.5z M15 13.5h3.5A1.5 1.5 0 0 1 20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15a1.5 1.5 0 0 1-1.5-1.5V15a1.5 1.5 0 0 1 1.5-1.5z",
  libro: "M3 5h5.5A3.5 3.5 0 0 1 12 8.5V20a3 3 0 0 0-3-3H3z M21 5h-5.5A3.5 3.5 0 0 0 12 8.5V20a3 3 0 0 1 3-3h6z",
  formas:
    "M12 3.5l3.5 6h-7z M5.75 13.5h4a.75.75 0 0 1 .75.75v4a.75.75 0 0 1-.75.75h-4a.75.75 0 0 1-.75-.75v-4a.75.75 0 0 1 .75-.75z M19.5 16.25a2.75 2.75 0 1 1-5.5 0 2.75 2.75 0 0 1 5.5 0z",
  usuarioCirculo: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M6.3 18.3a6.5 6.5 0 0 1 11.4 0",
  calendarioPuntos:
    "M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M4 10h16 M8.5 3v4 M15.5 3v4 M8 13.5h.01 M12 13.5h.01 M16 13.5h.01 M8 17h.01 M12 17h.01 M16 17h.01",
  grafico: "M4 4v16h16 M8.5 16v-5 M12.5 16V7.5 M16.5 16v-3.5",
  charla: "M6 4h12a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-8l-4.5 3.5V17H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z M8 9h8 M8 12.5h5.5",
  burbuja: "M20.5 11.5a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5l1.6-4.3A8.5 8.5 0 1 1 20.5 11.5z",
  // "Acerca de nosotros": tres personas, la del medio adelante.
  equipo:
    "M15 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M6.5 20c0-3 2.5-5 5.5-5s5.5 2 5.5 5 M7.5 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0z M2.5 18.5c0-1.9 1.2-3.2 3-3.5 M20.5 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0z M21.5 18.5c0-1.9-1.2-3.2-3-3.5",
  // Roles del equipo: código (Frontend), paleta (UX/UI), servidor (Backend) y escudo con tilde (QA).
  codigo: "M8 8l-4 4 4 4 M16 8l4 4-4 4 M13.5 5l-3 14",
  paleta:
    "M12 3a9 9 0 0 0 0 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.7-1.7H16a5 5 0 0 0 5-5C21 6.6 17 3 12 3z M7.5 11.5h.01 M10 7.5h.01 M14.5 7.5h.01 M17 11h.01",
  servidor: "M4 4h16v6H4z M4 14h16v6H4z M8 7h.01 M8 17h.01",
  escudo: "M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z M8.5 12l2.5 2.5 4.5-5",
  // Dar vuelta (la foto de cada integrante): dos flechas en círculo.
  girar: "M20 12a8 8 0 0 1-14.3 4.9 M4 12a8 8 0 0 1 14.3-4.9 M18.5 3v4.2h-4.2 M5.5 21v-4.2h4.2",
};

export default function Icono({ nombre, className = "size-5" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <path d={trazos[nombre]} />
    </svg>
  );
}
