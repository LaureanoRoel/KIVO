// Cierre de sesión por inactividad (pedido de Laureano, 2026-11-27): a los 15 minutos sin usar Kivo la sesión se
// cierra sola, para que nadie siga con la cuenta abierta en una compu que quedó sola. Un minuto antes aparece un
// aviso para seguir (features/auth/AvisoInactividad.jsx).
//
// La última actividad (un clic, una tecla, el scroll) se guarda en localStorage:
// - todas las pestañas comparten el mismo reloj: si se usa una, las otras no se cierran;
// - si se cierra el navegador y se vuelve después de más de 15 minutos, la sesión ya no sigue abierta.
// Para no escribir a cada movimiento del mouse, se guarda como mucho cada 5 segundos (la pestaña que se está usando
// lleva la cuenta exacta en memoria).

export const MINUTOS_SIN_ACTIVIDAD = 15;
export const LIMITE_MS = MINUTOS_SIN_ACTIVIDAD * 60 * 1000;
// El aviso aparece cuando falta este tiempo para el cierre.
export const AVISO_MS = 60 * 1000;
export const CLAVE_ACTIVIDAD = "innovalab:ultima-actividad";
const GUARDAR_CADA_MS = 5 * 1000;

let ultimaEnMemoria = 0;
let ultimaGuardada = 0;

function leerGuardada() {
  try {
    return Number(localStorage.getItem(CLAVE_ACTIVIDAD)) || 0;
  } catch {
    return 0; // sin acceso al almacenamiento (modo privado estricto): se cuenta solo en esta pestaña
  }
}

// Hubo actividad. guardarYa: sin esperar los 5 s (al ingresar o al tocar "Seguir conectado").
export function marcarActividad({ guardarYa = false } = {}) {
  const ahora = Date.now();
  ultimaEnMemoria = ahora;
  if (!guardarYa && ahora - ultimaGuardada < GUARDAR_CADA_MS) return;
  ultimaGuardada = ahora;
  try {
    localStorage.setItem(CLAVE_ACTIVIDAD, String(ahora));
  } catch {
    // sin almacenamiento: alcanza con la memoria de esta pestaña
  }
}

// Cuánto pasó desde la última actividad en cualquier pestaña, en ms. null si todavía no hay ninguna anotada (por
// ejemplo, la primera vez que se abre esta versión con una sesión ya iniciada): en ese caso no se cierra nada.
export function tiempoSinActividad() {
  const ultima = Math.max(ultimaEnMemoria, leerGuardada());
  return ultima ? Date.now() - ultima : null;
}

export const inactividadVencida = () => (tiempoSinActividad() ?? 0) >= LIMITE_MS;
