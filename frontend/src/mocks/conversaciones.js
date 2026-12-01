// Charlas de WhatsApp de ejemplo para la Bandeja en el modo de prueba (services/bandeja-mock.js).
// "hace": minutos desde el mensaje. Los clientes y sus pedidos son los de mocks/clientes.js y mocks/pedidos.js.
export const conversacionesSemilla = [
  {
    id: "conv-camila",
    emprendimientoId: "emp-demo",
    iaActiva: true,
    noLeidos: 0,
    notas: "",
    contacto: { id: "ct-camila", nombre: "Camila López", telefono: "5491151209900", etapa: "cliente", clienteId: "cli-camila" },
    mensajes: [
      { autor: "cliente", texto: "¡Hola! Quiero 2 remeras talle S y una tote de lona", hace: 52 },
      { autor: "ia", texto: "¡Hola, Camila! Te armé el pedido: 2 Remeras básicas (S) y 1 Tote de lona. ¿Lo retirás o te lo enviamos?", hace: 51 },
      { autor: "cliente", texto: "Con envío a Av. Corrientes 1450, 3.° B", hace: 47 },
      { autor: "ia", texto: "¡Listo! Quedó en Recibidos, con envío a Av. Corrientes 1450, 3.° B. Te avisamos cuando salga.", hace: 46 },
    ],
  },
  {
    id: "conv-lucia",
    emprendimientoId: "emp-demo",
    iaActiva: false,
    noLeidos: 2,
    notas: "Prefiere pagar por transferencia.",
    contacto: { id: "ct-lucia", nombre: "Lucía Fernández", telefono: "5491145678901", etapa: "interesado", clienteId: "cli-lucia" },
    mensajes: [
      { autor: "cliente", texto: "Hola, ¿el buzo clásico viene en talle L?", hace: 30 },
      { autor: "ia", texto: "¡Hola, Lucía! Sí, el Buzo clásico viene en L y hay stock. ¿Querés que te lo reserve?", hace: 29 },
      { autor: "cliente", texto: "Quería hablar con alguien para pagar por transferencia", hace: 12 },
      { autor: "ia", texto: "Le aviso al emprendimiento para que te escriba enseguida.", hace: 11 },
      { autor: "cliente", texto: "¡Gracias! Quedo atenta", hace: 6 },
    ],
  },
  {
    id: "conv-diego",
    emprendimientoId: "emp-demo",
    iaActiva: true,
    noLeidos: 0,
    notas: "",
    contacto: { id: "ct-diego", nombre: "Diego Pérez", telefono: "5491147895566", etapa: "en_conversacion", clienteId: "cli-diego" },
    mensajes: [
      { autor: "cliente", texto: "¿Hasta qué hora puedo pasar a retirar?", hace: 190 },
      { autor: "ia", texto: "¡Hola, Diego! Podés retirar de lunes a viernes hasta las 19 h.", hace: 189 },
    ],
  },
  {
    id: "conv-nuevo",
    emprendimientoId: "emp-demo",
    iaActiva: true,
    noLeidos: 1,
    notas: "",
    contacto: { id: "ct-nuevo", nombre: "", telefono: "5491144449876", etapa: "nuevo", clienteId: null },
    mensajes: [{ autor: "cliente", texto: "Hola, ¿hacen envíos a Quilmes?", hace: 60 * 30 }],
  },
];
