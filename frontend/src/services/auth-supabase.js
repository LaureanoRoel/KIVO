// Sesión y cuentas REALES: login con Supabase Auth + emprendimientos con la API de backend
// (GET/POST /api/business). Mismas funciones y misma forma de "sesión" que auth-mock.js, así las
// pantallas no cambian. services/auth.js decide cuál se usa.
import { api, NoDisponible } from "@/services/api";
import { MAX_EMPRENDIMIENTOS, SesionVencida } from "@/services/auth-mock";
import { guardarEmprendimientoActivo, leerEmprendimientoActivo } from "@/services/emprendimiento-activo";
import { aBusiness, aEmprendimiento } from "@/services/mapeos";
import { guardarRecorridoVisto, recorridoVistoEnEsteNavegador } from "@/services/recorrido-visto";
import { errorDeConexion } from "@/services/red";
import { supabase } from "@/services/supabase";

// Si Supabase responde algo que no está en la lista, se dice qué fue lo que no se pudo hacer.
const NO_SE_PUDO = {
  ingreso: "No pudimos completar el ingreso. Probá de nuevo en unos segundos.",
  registro: "No pudimos crear tu cuenta. Probá de nuevo en unos segundos.",
  recuperacion: "No pudimos mandarte el mail para cambiar la contraseña. Probá de nuevo en unos segundos.",
  contrasena: "No pudimos guardar la contraseña nueva. Probá de nuevo en unos segundos.",
};

// Mensajes de Supabase (en inglés) → mensajes amables (#6: guiar, no culpar). Van de lo más puntual a lo más general:
// por ejemplo, "Password is known to be weak" tiene que ganarle a la regla general de la contraseña.
function traducirErrorDeAuth(error, operacion = "ingreso") {
  const mensaje = error?.message ?? "";
  if (/invalid login credentials/i.test(mensaje)) return new Error("El correo o la contraseña no coinciden. Revisalos e intentá de nuevo.");
  if (/email not confirmed/i.test(mensaje)) return new Error("Todavía no confirmaste tu correo. Revisá tu bandeja de entrada (y el spam).");
  if (/already registered|already been registered/i.test(mensaje)) return new Error("Ya existe una cuenta con ese correo. ¿Querés ingresar?");
  // "For security purposes, you can only request this after 47 seconds": se pidió otro mail enseguida.
  if (/security purposes|only request this after/i.test(mensaje)) {
    return new Error("Por seguridad, hay que esperar un minuto antes de pedir otro mail. Probá de nuevo en un ratito.");
  }
  if (/email rate limit/i.test(mensaje)) return new Error("Pediste muchos mails en poco tiempo. Esperá unos minutos y probá de nuevo.");
  if (/rate limit|too many/i.test(mensaje)) return new Error("Hubo muchos intentos en poco tiempo. Esperá unos minutos y probá de nuevo.");
  if (/not authorized/i.test(mensaje)) {
    return new Error("No pudimos mandar el mail a ese correo: el servidor de correo de prueba solo manda a direcciones autorizadas. Avisale al equipo.");
  }
  if (/signups? not allowed|signup is disabled/i.test(mensaje)) return new Error("Por ahora no se pueden crear cuentas nuevas. Probá más tarde.");
  if (/email address .*invalid|invalid email|unable to validate email/i.test(mensaje)) {
    return new Error("Ese correo no parece válido. Revisá que esté bien escrito.");
  }
  if (/different from the old|same password/i.test(mensaje)) return new Error("La contraseña nueva tiene que ser distinta de la anterior.");
  if (/weak|easy to guess|pwned/i.test(mensaje)) return new Error("Esa contraseña es muy fácil de adivinar. Probá con una más larga, con números o símbolos.");
  if (/password/i.test(mensaje)) return new Error("La contraseña no cumple los requisitos. Probá con una más larga.");
  if (/fetch|network/i.test(mensaje)) return errorDeConexion();
  return new Error(NO_SE_PUDO[operacion]);
}

// recorridoVisto: ya terminó u omitió el recorrido guiado, en la cuenta (cualquier dispositivo) o en este navegador.
function usuarioDe(user) {
  return {
    id: user.id,
    nombre: user.user_metadata?.nombre ?? user.email.split("@")[0],
    correo: user.email,
    recorridoVisto: Boolean(user.user_metadata?.recorrido_visto) || recorridoVistoEnEsteNavegador(user.id),
  };
}

// Arma la misma "sesión" que el modo de prueba: usuario + sus emprendimientos + el activo.
async function armarSesion(user) {
  const emprendimientos = (await api.get("/business")).map(aEmprendimiento);
  const activo = leerEmprendimientoActivo();
  const activoValido = emprendimientos.some((e) => e.id === activo) ? activo : null;
  if (!activoValido) guardarEmprendimientoActivo(null);
  return { usuario: usuarioDe(user), emprendimientos, emprendimientoActivoId: activoValido };
}

async function usuarioActual() {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new SesionVencida();
  return data.session.user;
}

export async function obtenerSesion() {
  const { data } = await supabase.auth.getSession();
  if (!data.session) return null;
  return armarSesion(data.session.user);
}

// Supabase renueva el token solo; la sesión sigue vigente mientras haya una guardada.
export function sesionVigente() {
  return true;
}

export async function iniciarSesion({ correo, contrasena }) {
  const { data, error } = await supabase.auth.signInWithPassword({ email: correo, password: contrasena });
  if (error) throw traducirErrorDeAuth(error);
  guardarEmprendimientoActivo(null); // al ingresar se elige el emprendimiento (decisiones §4)
  return armarSesion(data.user);
}

export async function iniciarSesionDemo() {
  throw new Error("La cuenta demo solo existe con los datos de prueba.");
}

// Vuelta desde el link del mail de confirmación: Supabase confirma la cuenta y vuelve a la app con datos
// en la URL (#access_token=…&type=signup, o error_code=otp_expired si el link venció o ya se usó).
// Devuelve "confirmado", "vencido" o null, y limpia la URL para que el token no quede a la vista.
export function leerVueltaDelCorreo() {
  if (typeof window === "undefined") return null;
  const datos = new URLSearchParams(`${window.location.search.slice(1)}&${window.location.hash.slice(1)}`);
  // El link de "recuperar contraseña" lo lee su pantalla (/restablecer): acá no se toca ni se limpia.
  if (window.location.pathname === "/restablecer" || datos.get("type") === "recovery") return null;
  let resultado = null;
  if (datos.get("error_code") || datos.get("error")) resultado = "vencido";
  else if (datos.get("type") === "signup" || datos.get("access_token")) resultado = "confirmado";
  if (resultado) window.history.replaceState(null, "", window.location.pathname);
  return resultado;
}

// --- Recuperar la contraseña (Supabase Auth) ---------------------------------------------------------
// 1) Se pide el mail: el link vuelve a /restablecer. Supabase no avisa si el correo tiene cuenta (por
//    seguridad), así que la pantalla responde lo mismo en los dos casos.
export async function pedirRecuperacion(correo) {
  const { error } = await supabase.auth.resetPasswordForEmail(correo, {
    redirectTo: typeof window !== "undefined" ? `${window.location.origin}/restablecer` : undefined,
  });
  if (error) throw traducirErrorDeAuth(error, "recuperacion");
}

// 2) Al volver del link: #access_token=…&refresh_token=…&type=recovery (o error_code si venció).
//    Devuelve { tokens }, { vencido: true } o null si no hay link, y limpia la URL (el token no queda a la vista).
export function leerLinkDeRecuperacion() {
  if (typeof window === "undefined") return null;
  const datos = new URLSearchParams(`${window.location.search.slice(1)}&${window.location.hash.slice(1)}`);
  const limpiar = () => window.history.replaceState(null, "", window.location.pathname);
  if (datos.get("error_code") || datos.get("error")) {
    limpiar();
    return { vencido: true };
  }
  if (datos.get("type") !== "recovery" || !datos.get("access_token")) return null;
  limpiar();
  return { tokens: { access_token: datos.get("access_token"), refresh_token: datos.get("refresh_token") } };
}

// 3) Guarda la contraseña nueva con la sesión del link y la cierra: la persona entra después con la nueva.
//    Si falla (ej. es igual a la anterior), la sesión queda para poder reintentar.
export async function restablecerContrasena(tokens, contrasena) {
  const { error: errorSesion } = await supabase.auth.setSession(tokens);
  if (errorSesion) throw new Error("El link para cambiar la contraseña venció o ya se usó. Pedí uno nuevo.");
  const { error } = await supabase.auth.updateUser({ password: contrasena });
  if (error) throw traducirErrorDeAuth(error, "contrasena");
  await supabase.auth.signOut();
}

// Registro: crea la cuenta en Supabase Auth. El emprendimiento se pide después en /onboarding.
// Si el proyecto pide confirmar el correo, todavía no hay sesión: devolvemos requiereConfirmacion.
export async function registrarCuenta({ nombre, correo, contrasena }) {
  const { data, error } = await supabase.auth.signUp({
    email: correo,
    password: contrasena,
    options: {
      data: { nombre },
      // El link del mail de confirmación vuelve a nuestra pantalla de acceso.
      emailRedirectTo: typeof window !== "undefined" ? `${window.location.origin}/acceso` : undefined,
    },
  });
  if (error) throw traducirErrorDeAuth(error, "registro");
  // Supabase no avisa si el correo ya existía (por seguridad): devuelve un usuario sin identidades.
  if (data.user && data.user.identities?.length === 0) {
    throw new Error("Ya existe una cuenta con ese correo. ¿Querés ingresar?");
  }
  if (!data.session) return { sesion: null, requiereConfirmacion: true };
  guardarEmprendimientoActivo(null);
  return { sesion: await armarSesion(data.user), requiereConfirmacion: false };
}

// activar: false para sumar el 2.º o el 3.º sin dejar de usar el que está abierto ("Configuración inicial":
// "podés activarlo ahora o más adelante desde el selector"). Si no había ninguno activo, queda activo igual.
export async function crearEmprendimiento(datos, { activar = true } = {}) {
  const user = await usuarioActual();
  let creado;
  try {
    creado = aEmprendimiento(await api.post("/business", aBusiness(datos)));
  } catch (error) {
    // 409 "Registro duplicado": backend arma el link del emprendimiento (slug) con el nombre y ese nombre ya lo usa
    // otra cuenta. Mientras backend no le agregue un sufijo solo, que se entienda qué hacer.
    if (error.estado === 409) throw new Error("Ya hay un emprendimiento con ese nombre. Probá con otro: por ejemplo, sumale tu ciudad o tu apellido.");
    throw error;
  }
  if (activar || !leerEmprendimientoActivo()) guardarEmprendimientoActivo(creado.id);
  return armarSesion(user);
}

export async function cambiarEmprendimiento(emprendimientoId) {
  const user = await usuarioActual();
  const sesion = await armarSesion(user);
  if (!sesion.emprendimientos.some((e) => e.id === emprendimientoId)) {
    throw new Error("No encontramos ese emprendimiento en tu cuenta.");
  }
  guardarEmprendimientoActivo(emprendimientoId);
  return { ...sesion, emprendimientoActivoId: emprendimientoId };
}

// Backend todavía no tiene PATCH /api/business/:id (pedido en docs/contratos.md).
// Editar el emprendimiento (PATCH /api/business/:id). El slug no cambia al renombrar: es el link público.
// El logo todavía no se puede subir (backend no tiene dónde guardar imágenes): si se eligió uno nuevo, se
// guarda todo lo demás y se devuelve un aviso. Quitar el logo sí funciona.
export async function actualizarEmprendimiento(emprendimientoId, datos) {
  const user = await usuarioActual();
  const logoNuevo = typeof datos.logoUrl === "string" && datos.logoUrl.startsWith("data:");
  const { logoUrl, ...resto } = aBusiness(datos);
  await api.patch(`/business/${emprendimientoId}`, logoNuevo ? resto : { ...resto, logoUrl });
  const sesion = await armarSesion(user);
  return logoNuevo ? { ...sesion, aviso: new NoDisponible("Subir el logo todavía no está disponible.").message } : sesion;
}

export async function cerrarSesion() {
  guardarEmprendimientoActivo(null);
  await supabase.auth.signOut(); // local: funciona aunque no haya conexión con la API
}

// Recorrido guiado terminado u omitido. Primero en este navegador (al instante y sin red) y después en la cuenta
// de Supabase Auth (user_metadata, el mismo lugar que el nombre del registro), así no vuelve a aparecer en otro
// dispositivo. No necesita backend. Si la cuenta no se puede actualizar (sin conexión), alcanza con lo local.
export async function marcarRecorridoVisto() {
  const user = await usuarioActual();
  guardarRecorridoVisto(user.id);
  await supabase.auth.updateUser({ data: { recorrido_visto: true } });
}

export { MAX_EMPRENDIMIENTOS, SesionVencida };
