// "Red" SIMULADA para los servicios con mocks (#23). Con backend, este papel lo cumple fetch.
//
// Para probar los errores sin backend:
// - Poner el navegador sin conexión (F12 → Network → Offline), o
// - En la consola: localStorage.setItem("innovalab:simular-falla-red", "si")  (y removeItem para volver).

export const MENSAJE_SIN_CONEXION = "Sin conexión. Revisá tu internet e intentá de nuevo.";
// Hay internet, pero el servidor no contestó: está caído, reiniciándose o despertándose (en el plan gratis de Render se
// duerme después de 15 minutos sin uso y tarda hasta un minuto en volver).
export const MENSAJE_SIN_SERVIDOR =
  "No pudimos comunicarnos con el servidor de Kivo. Puede estar arrancando: probá de nuevo en un minuto.";

export class ErrorDeRed extends Error {
  constructor(mensaje = MENSAJE_SIN_CONEXION) {
    super(mensaje);
    this.name = "ErrorDeRed";
  }
}

// El pedido a un servidor no llegó o no volvió. Distingue si falla la conexión de la persona o el servidor, así el
// mensaje no la manda a revisar su internet cuando anda bien.
export function errorDeConexion() {
  const sinInternet = typeof navigator !== "undefined" && navigator.onLine === false;
  return new ErrorDeRed(sinInternet ? MENSAJE_SIN_CONEXION : MENSAJE_SIN_SERVIDOR);
}

function hayFallaSimulada() {
  try {
    return localStorage.getItem("innovalab:simular-falla-red") === "si";
  } catch {
    return false;
  }
}

// Solo espera (para operaciones locales que no dependen de la red, como cerrar sesión).
export const demorar = (ms = 300) => new Promise((resolver) => setTimeout(resolver, ms));

// Espera como si fuera una llamada a la API (para ver los estados de carga) y, si no hay red, falla.
export async function simularRed(ms = 300) {
  await demorar(ms);
  const sinConexion = typeof navigator !== "undefined" && navigator.onLine === false;
  if (sinConexion || hayFallaSimulada()) throw new ErrorDeRed();
}
