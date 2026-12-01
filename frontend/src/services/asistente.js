// Punto único del Asistente IA para las pantallas. Elige el modo según services/config.js:
// respuestas con los datos de prueba (asistente-mock.js) o la API de backend (asistente-api.js).
import * as real from "@/services/asistente-api";
import * as mock from "@/services/asistente-mock";
import { USAR_MOCKS } from "@/services/config";

const modo = USAR_MOCKS ? mock : real;

// Devuelve { tipo: "mensaje", texto } o { tipo: "datos", resultados: [{ funcion, texto, productos | clientes | pedidos }] }.
// Si falla, el error trae el mensaje para mostrar.
export const preguntarAlAsistente = (...args) => modo.preguntarAlAsistente(...args);
