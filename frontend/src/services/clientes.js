// Punto único de clientes para las pantallas. Elige el modo según services/config.js:
// datos de prueba (clientes-mock.js) o la API de backend (clientes-api.js).
import * as real from "@/services/clientes-api";
import * as mock from "@/services/clientes-mock";
import { USAR_MOCKS } from "@/services/config";

const modo = USAR_MOCKS ? mock : real;

export { ClienteDuplicado, soloDigitos } from "@/services/clientes-comun";

export const obtenerClientes = (...args) => modo.obtenerClientes(...args);
export const crearCliente = (...args) => modo.crearCliente(...args);
export const actualizarCliente = (...args) => modo.actualizarCliente(...args);
