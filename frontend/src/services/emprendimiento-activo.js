// Qué emprendimiento está activo en el modo real (backend lo recibe en el header X-Business-Id).
// Se guarda en el navegador para recordarlo al recargar la página.
const CLAVE = "innovalab:emprendimiento-activo";

export function leerEmprendimientoActivo() {
  try {
    return localStorage.getItem(CLAVE);
  } catch {
    return null;
  }
}

export function guardarEmprendimientoActivo(id) {
  if (id) localStorage.setItem(CLAVE, id);
  else localStorage.removeItem(CLAVE);
}
