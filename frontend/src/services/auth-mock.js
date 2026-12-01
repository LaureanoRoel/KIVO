// Sesión y cuentas SIMULADAS (modo de prueba). services/auth.js decide si se usa este archivo o
// auth-supabase.js (modo real). Las pantallas nunca importan este archivo directo.
//
// "Base de datos" simulada: los usuarios y emprendimientos de src/mocks/ (UsuarioDEMO) + los que se
// registran desde la app, que se guardan en el localStorage de este navegador.
import { usuarios as usuariosDemo, USUARIO_DEMO_ID } from "@/mocks/usuarios";
import { emprendimientos as emprendimientosDemo, MAX_EMPRENDIMIENTOS } from "@/mocks/emprendimientos";
import { guardarRecorridoVisto, recorridoVistoEnEsteNavegador } from "@/services/recorrido-visto";
import { demorar, simularRed } from "@/services/red";

export { MAX_EMPRENDIMIENTOS };

const CLAVES = {
  sesion: "innovalab:sesion",
  usuarios: "innovalab:usuarios",
  emprendimientos: "innovalab:emprendimientos",
  // Cambios hechos desde Perfil sobre emprendimientos de src/mocks/ (que no se pueden modificar).
  cambiosEmprendimientos: "innovalab:emprendimientos-cambios",
};

// La sesión dura 8 horas desde que se ingresa (#23). Para probar el vencimiento sin esperar: en la
// consola, cambiar "venceEn" de innovalab:sesion por un número viejo (ej. 0) y esperar ~30 s.
export const DURACION_SESION_MS = 8 * 60 * 60 * 1000;

export class SesionVencida extends Error {
  constructor() {
    super("Tu sesión venció por seguridad. Ingresá de nuevo para seguir.");
    this.name = "SesionVencida";
  }
}

function leer(clave, porDefecto) {
  try {
    return JSON.parse(localStorage.getItem(clave)) ?? porDefecto;
  } catch {
    return porDefecto;
  }
}

function escribir(clave, valor) {
  localStorage.setItem(clave, JSON.stringify(valor));
}

const todosLosUsuarios = () => [...usuariosDemo, ...leer(CLAVES.usuarios, [])];
function todosLosEmprendimientos() {
  const cambios = leer(CLAVES.cambiosEmprendimientos, {});
  return [...emprendimientosDemo, ...leer(CLAVES.emprendimientos, [])].map((e) => ({ ...e, ...cambios[e.id] }));
}

// "Pastelería Ana" → "pasteleria-ana"
function crearSlug(nombre) {
  return nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// venceEn se fija al ingresar y se conserva al cambiar de emprendimiento.
function guardarSesion(usuarioId, emprendimientoActivoId, venceEn = Date.now() + DURACION_SESION_MS) {
  escribir(CLAVES.sesion, { usuarioId, emprendimientoActivoId, venceEn });
}

// Sin fecha de vencimiento (sesiones viejas) también cuenta como vencida.
const estaVencida = (guardada) => !guardada.venceEn || Date.now() >= guardada.venceEn;

// Chequeo rápido y sin red, para revisar cada tanto mientras la app está abierta.
export function sesionVigente() {
  const guardada = leer(CLAVES.sesion, null);
  return Boolean(guardada) && !estaVencida(guardada);
}

// Arma la sesión completa. Solo incluye los emprendimientos del usuario (aislamiento, decisiones §6).
// Nunca devuelve la contraseña.
function armarSesion(usuarioId, emprendimientoActivoId) {
  const usuario = todosLosUsuarios().find((u) => u.id === usuarioId);
  if (!usuario) return null;

  const propios = todosLosEmprendimientos().filter((e) => e.usuarioId === usuarioId);
  const activo = propios.find((e) => e.id === emprendimientoActivoId) ?? null;

  return {
    usuario: { id: usuario.id, nombre: usuario.nombre, correo: usuario.correo, recorridoVisto: recorridoVistoEnEsteNavegador(usuario.id) },
    emprendimientos: propios,
    emprendimientoActivoId: activo?.id ?? null,
  };
}

// Al ingresar no hay emprendimiento activo: la app pregunta con cuál entrar (/elegir-emprendimiento).
function abrirSesion(usuarioId, emprendimientoActivoId = null) {
  guardarSesion(usuarioId, emprendimientoActivoId);
  return armarSesion(usuarioId, emprendimientoActivoId);
}

// En el modo de prueba no hay mail de confirmación (ver auth-supabase.js).
export function leerVueltaDelCorreo() {
  return null;
}

// Recuperar la contraseña: en el modo de prueba no se mandan mails. Se simula el pedido y no hay link que leer.
export async function pedirRecuperacion() {
  await simularRed();
}

export function leerLinkDeRecuperacion() {
  return null;
}

export async function restablecerContrasena() {
  throw new Error("En el modo de prueba no hay mails, así que la contraseña no se puede cambiar por link.");
}

// Lee la sesión guardada (es local: no falla sin conexión). Si venció, la borra y avisa.
export async function obtenerSesion() {
  await demorar();
  const guardada = leer(CLAVES.sesion, null);
  if (!guardada) return null;
  if (estaVencida(guardada)) {
    localStorage.removeItem(CLAVES.sesion);
    throw new SesionVencida();
  }
  return armarSesion(guardada.usuarioId, guardada.emprendimientoActivoId);
}

export async function iniciarSesion({ correo, contrasena }) {
  await simularRed();
  const usuario = todosLosUsuarios().find((u) => u.correo === correo && u.contrasena === contrasena);
  if (!usuario) {
    throw new Error("El correo o la contraseña no coinciden. Revisalos e intentá de nuevo.");
  }
  return abrirSesion(usuario.id);
}

export async function iniciarSesionDemo() {
  await simularRed();
  return abrirSesion(USUARIO_DEMO_ID);
}

// Registro: solo la cuenta (el emprendimiento se crea después en /onboarding con crearEmprendimiento).
// Devuelve { sesion, requiereConfirmacion } igual que el modo real; acá nunca hace falta confirmar.
// OJO: la contraseña queda en texto plano en el localStorage solo porque es una simulación.
export async function registrarCuenta({ nombre, correo, contrasena }) {
  await simularRed(500);
  if (todosLosUsuarios().some((u) => u.correo === correo)) {
    throw new Error("Ya existe una cuenta con ese correo. ¿Querés ingresar?");
  }
  const usuario = { id: `usr-${crypto.randomUUID()}`, nombre, correo, contrasena };
  escribir(CLAVES.usuarios, [...leer(CLAVES.usuarios, []), usuario]);
  return { sesion: abrirSesion(usuario.id), requiereConfirmacion: false };
}

// Edición desde Perfil (#22): solo el dueño puede cambiar su emprendimiento (aislamiento, §6).
// datos: { nombre, whatsapp, modalidadesEntrega, textoSaludo, logoUrl }
export async function actualizarEmprendimiento(emprendimientoId, datos) {
  await simularRed(400);
  const guardada = leer(CLAVES.sesion, null);
  const propio = guardada && todosLosEmprendimientos().find((e) => e.id === emprendimientoId && e.usuarioId === guardada.usuarioId);
  if (!propio) throw new Error("No encontramos ese emprendimiento en tu cuenta.");

  // Como en backend, el slug no cambia al renombrar: es el link público del emprendimiento.
  const cambios = { ...datos };
  const registrados = leer(CLAVES.emprendimientos, []);
  if (registrados.some((e) => e.id === emprendimientoId)) {
    escribir(CLAVES.emprendimientos, registrados.map((e) => (e.id === emprendimientoId ? { ...e, ...cambios } : e)));
  } else {
    escribir(CLAVES.cambiosEmprendimientos, { ...leer(CLAVES.cambiosEmprendimientos, {}), [emprendimientoId]: cambios });
  }
  return armarSesion(guardada.usuarioId, guardada.emprendimientoActivoId);
}

// Cerrar sesión es local: tiene que funcionar aunque no haya conexión.
export async function cerrarSesion() {
  await demorar(150);
  localStorage.removeItem(CLAVES.sesion);
}

// Recorrido guiado terminado u omitido: no vuelve a aparecer solo (se puede ver otra vez desde "Ayuda").
export async function marcarRecorridoVisto() {
  const guardada = leer(CLAVES.sesion, null);
  if (guardada) guardarRecorridoVisto(guardada.usuarioId);
}

export async function cambiarEmprendimiento(emprendimientoId) {
  await simularRed(150);
  const guardada = leer(CLAVES.sesion, null);
  const sesion = guardada && armarSesion(guardada.usuarioId, emprendimientoId);
  if (!sesion || sesion.emprendimientoActivoId !== emprendimientoId) {
    throw new Error("No encontramos ese emprendimiento en tu cuenta.");
  }
  guardarSesion(guardada.usuarioId, emprendimientoId, guardada.venceEn);
  return sesion;
}

// Crear otro emprendimiento (onboarding o "Agregar emprendimiento", hasta 3 por cuenta, §4).
// datos: { nombre, whatsapp, modalidadesEntrega }. Queda como emprendimiento activo, salvo activar: false
// (y siempre que ya haya otro activo), igual que en auth-supabase.js.
export async function crearEmprendimiento(datos, { activar = true } = {}) {
  await simularRed(400);
  const guardada = leer(CLAVES.sesion, null);
  if (!guardada) throw new SesionVencida();
  const propios = todosLosEmprendimientos().filter((e) => e.usuarioId === guardada.usuarioId);
  if (propios.length >= MAX_EMPRENDIMIENTOS) {
    throw new Error(`Ya tenés ${MAX_EMPRENDIMIENTOS} emprendimientos, que es el máximo por cuenta.`);
  }
  const nuevo = {
    id: `emp-${crypto.randomUUID()}`,
    usuarioId: guardada.usuarioId,
    nombre: datos.nombre,
    slug: crearSlug(datos.nombre),
    whatsapp: datos.whatsapp ?? "",
    modalidadesEntrega: datos.modalidadesEntrega,
    logoUrl: null,
    textoSaludo: "",
  };
  escribir(CLAVES.emprendimientos, [...leer(CLAVES.emprendimientos, []), nuevo]);
  const activoId = activar || !guardada.emprendimientoActivoId ? nuevo.id : guardada.emprendimientoActivoId;
  guardarSesion(guardada.usuarioId, activoId, guardada.venceEn);
  return armarSesion(guardada.usuarioId, activoId);
}
