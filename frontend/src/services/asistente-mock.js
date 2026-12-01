// Asistente IA en modo de prueba: no hay inteligencia artificial. Reconoce algunas palabras de la pregunta y
// contesta con la misma forma que el modo real (asistente-api.js), con los datos de prueba de este navegador. Así la
// pantalla se puede mostrar entera sin backend.
import { obtenerProductos } from "@/services/catalogo-mock";
import { obtenerClientes } from "@/services/clientes-mock";
import { obtenerPedidos } from "@/services/pedidos-mock";

const espera = (ms) => new Promise((resolver) => setTimeout(resolver, ms));
const normalizar = (texto) =>
  texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

const PRESENTACION = `¡Hola! En el modo de prueba no hay inteligencia artificial conectada, pero puedo mostrarte tus datos de ejemplo. Preguntame por:

* **Productos y stock:** cuánto te queda de cada uno.
* **Pedidos y cobros:** qué tenés para entregar, qué falta cobrar y qué se vende más.
* **Clientes:** quiénes te compraron y cómo contactarlos.`;

export async function preguntarAlAsistente(emprendimientoId, pregunta) {
  await espera(700);
  const texto = normalizar(pregunta);
  // Como Gemini en el modo real: "más vendido" y los cobros se responden con los pedidos.
  if (/client/.test(texto)) {
    return { tipo: "datos", resultados: [{ funcion: "obtenerClientes", texto: "", clientes: await obtenerClientes(emprendimientoId) }] };
  }
  if (/pedido|cobr|vend|venta|entreg|deb/.test(texto)) {
    return { tipo: "datos", resultados: [{ funcion: "obtenerPedidos", texto: "", pedidos: await obtenerPedidos(emprendimientoId) }] };
  }
  if (/product|stock|catalog|precio/.test(texto)) {
    return { tipo: "datos", resultados: [{ funcion: "obtenerProductos", texto: "", productos: await obtenerProductos(emprendimientoId) }] };
  }
  return { tipo: "mensaje", texto: PRESENTACION };
}
