// Si la persona ya terminó (u omitió) el recorrido guiado, guardado en ESTE navegador. Lo usan los dos modos de la
// sesión (auth-mock.js y auth-supabase.js). En el modo real, además, queda en la cuenta de Supabase
// (user_metadata.recorrido_visto), así no vuelve a aparecer en otro dispositivo.
const CLAVE = "innovalab:recorrido-visto";

function leerTodos() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE)) ?? {};
  } catch {
    return {};
  }
}

export function recorridoVistoEnEsteNavegador(usuarioId) {
  return Boolean(leerTodos()[usuarioId]);
}

export function guardarRecorridoVisto(usuarioId) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify({ ...leerTodos(), [usuarioId]: true }));
  } catch {
    // Sin almacenamiento (modo privado estricto): en el modo real igual queda guardado en la cuenta.
  }
}
