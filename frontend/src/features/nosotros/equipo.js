// Integrantes del Equipo 8 de InnovaLab, en el orden que pasó Laureano (2026-11-27). Lo usa "Acerca de nosotros".
// - iniciales: se ven en el círculo mientras no haya foto.
// - foto: archivo cuadrado en public/equipo/ (ej. "/equipo/laureano.jpg"); la pantalla lo recorta en círculo.
//   null = todavía no hay foto.
// - linkedin: el perfil público. null si todavía no lo tiene: no se muestra el botón.
export const EQUIPO = [
  {
    id: "laureano",
    nombre: "Manuel Laureano Roel",
    iniciales: "LR",
    rol: "Frontend",
    foto: "/equipo/laureano.jpg",
    linkedin: "https://www.linkedin.com/in/manuel-laureano-roel-72b381152/",
  },
  {
    id: "yamila",
    nombre: "Yamila Tamara Valveson",
    iniciales: "YV",
    rol: "UX/UI",
    foto: "/equipo/yamila.jpg",
    linkedin: "https://www.linkedin.com/in/yamila-valveson-3395373aa/",
  },
  {
    id: "lorena",
    nombre: "Lorena Febbraro",
    iniciales: "LF",
    rol: "Backend",
    foto: "/equipo/lorena.jpg",
    linkedin: "https://www.linkedin.com/in/lorena-febbraro/",
  },
  {
    id: "gianluca",
    nombre: "Gianluca Vanella",
    iniciales: "GV",
    rol: "Backend",
    foto: "/equipo/gianluca.jpg",
    linkedin: "https://www.linkedin.com/in/gianluca-vanella-06b276215/",
  },
  {
    id: "isabel",
    nombre: "Isabel Espinoza",
    iniciales: "IE",
    rol: "Data",
    foto: "/equipo/isabel.jpg",
    linkedin: "https://www.linkedin.com/in/isabelespinozaba/",
  },
  {
    id: "ezequiel",
    nombre: "Ezequiel Bollon",
    iniciales: "EB",
    rol: "QA Tester",
    foto: "/equipo/ezequiel.jpg",
    linkedin: "https://www.linkedin.com/in/ezequielbollon/",
  },
  // Se sumó después (2026-11-27): va al final, sola en la última fila y centrada (ver PantallaNosotros).
  {
    id: "luciana",
    nombre: "Luciana Moreno",
    iniciales: "LM",
    rol: "Data",
    foto: "/equipo/luciana.jpg",
    linkedin: "https://www.linkedin.com/in/luciana-moreno-4a930714/",
  },
];

// Cómo se ve cada rol al dar vuelta la foto: su ícono, el color del círculo y qué abarca el rol (en general, no quién
// hizo qué). Los colores son los pasteles de la paleta, siempre con el texto oscuro encima (7:1 o más); los que
// comparten rol comparten color. UX/UI va en rosa y Frontend en lila (pedido de Laureano, 2026-11-27).
export const ROLES = {
  Frontend: { icono: "codigo", fondo: "bg-lila", descripcion: "Las pantallas que usás" },
  "UX/UI": { icono: "paleta", fondo: "bg-acento", descripcion: "El diseño y la experiencia" },
  Backend: { icono: "servidor", fondo: "bg-menta", descripcion: "El servidor y los datos" },
  Data: { icono: "grafico", fondo: "bg-turquesa", descripcion: "Las métricas y el análisis" },
  "QA Tester": { icono: "escudo", fondo: "bg-rosa-claro", descripcion: "Las pruebas de calidad" },
};
