// Punto único de la sesión para las pantallas. Elige el modo según services/config.js:
// - Modo de prueba (default, o si faltan las claves de Supabase): auth-mock.js
// - Modo real (NEXT_PUBLIC_USAR_MOCKS=false + claves): auth-supabase.js
// Las dos versiones tienen las mismas funciones y devuelven la misma forma de "sesión".
import * as mock from "@/services/auth-mock";
import * as real from "@/services/auth-supabase";
import { USAR_MOCKS } from "@/services/config";

const modo = USAR_MOCKS ? mock : real;

export { MAX_EMPRENDIMIENTOS, SesionVencida } from "@/services/auth-mock";
export { USAR_MOCKS };

export const leerVueltaDelCorreo = (...args) => modo.leerVueltaDelCorreo(...args);
export const pedirRecuperacion = (...args) => modo.pedirRecuperacion(...args);
export const leerLinkDeRecuperacion = (...args) => modo.leerLinkDeRecuperacion(...args);
export const restablecerContrasena = (...args) => modo.restablecerContrasena(...args);
export const obtenerSesion = (...args) => modo.obtenerSesion(...args);
export const sesionVigente = (...args) => modo.sesionVigente(...args);
export const iniciarSesion = (...args) => modo.iniciarSesion(...args);
export const iniciarSesionDemo = (...args) => modo.iniciarSesionDemo(...args);
export const registrarCuenta = (...args) => modo.registrarCuenta(...args);
export const crearEmprendimiento = (...args) => modo.crearEmprendimiento(...args);
export const cambiarEmprendimiento = (...args) => modo.cambiarEmprendimiento(...args);
export const actualizarEmprendimiento = (...args) => modo.actualizarEmprendimiento(...args);
export const cerrarSesion = (...args) => modo.cerrarSesion(...args);
export const marcarRecorridoVisto = (...args) => modo.marcarRecorridoVisto(...args);
