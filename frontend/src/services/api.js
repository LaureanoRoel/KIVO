// Cliente de la API REAL de backend (Express, ver documentacion.md en la raíz del repo).
// Arma cada pedido con el token de Supabase y el emprendimiento activo, y traduce los errores
// a mensajes amables. Backend responde en camelCase y sin envolver (el objeto o la lista directo).
import { URL_API } from "@/services/config";
import { leerEmprendimientoActivo } from "@/services/emprendimiento-activo";
import { errorDeConexion } from "@/services/red";
import { supabase } from "@/services/supabase";

export class ErrorDeApi extends Error {
  constructor(mensaje, estado, detalle, cuerpo = null) {
    super(mensaje);
    this.name = "ErrorDeApi";
    this.estado = estado; // 400, 401, 403, 404, 409...
    this.detalle = detalle; // lo que mande backend además del mensaje (ej. details de validación)
    // La respuesta entera: algunos errores traen más datos, como shortages en el 409 de confirmar (fila 9).
    this.cuerpo = cuerpo;
  }
}

// Algo que el front ya sabe hacer pero backend todavía no tiene endpoint (ver docs/contratos.md).
// Las pantallas lo muestran como aviso, no como falla, con un mensaje que dice qué todavía no se puede hacer. Antes
// terminaban en "Implementar backend."; desde el 2026-11-27 ya no (pedido de Laureano): era una nota para el equipo y
// no le explicaba nada a quien usa Kivo. Qué falta de backend está en docs/contratos.md.
export class NoDisponible extends Error {
  constructor(mensaje) {
    super(mensaje);
    this.name = "NoDisponible";
  }
}

// Evento del navegador que dispara un 401 de la API (lo escucha SesionContext).
export const EVENTO_SESION_VENCIDA = "innovalab:sesion-vencida";

// Qué decir según el código de la respuesta cuando backend no manda un mensaje que ya explique qué pasó.
const MENSAJES_POR_ESTADO = {
  400: "Algunos datos no se pudieron guardar así. Revisalos e intentá de nuevo.",
  401: "Tu sesión venció por seguridad. Ingresá de nuevo para seguir.",
  403: "Tu cuenta no tiene permiso para ver o cambiar esto.",
  404: "No encontramos lo que buscabas: puede que ya no exista. Actualizá la pantalla y probá de nuevo.",
  409: "Ya hay algo guardado con esos mismos datos. Cambiá el dato repetido y probá de nuevo.",
  413: "Lo que quisiste mandar pesa demasiado. Probá con algo más liviano (por ejemplo, una foto más chica).",
  429: "Hubo muchos intentos seguidos. Esperá unos segundos y probá de nuevo.",
  500: "Tuvimos un problema de nuestro lado. Probá de nuevo en unos minutos.",
  // También para 502 y 504 sin mensaje: los manda Render (delante del servidor) mientras arranca o si tarda demasiado.
  503: "El servidor está arrancando o tardó demasiado en responder. Probá de nuevo en un minuto.",
};

// Mensajes generales de backend (src/middlewares/errorHandler.js, auth.js y app.js) que no dicen qué pasó: van con el
// del código que corresponde. En minúsculas para comparar.
const GENERICOS_DE_BACKEND = {
  "validación fallida": 400,
  "datos inválidos": 400,
  "dato inválido": 400,
  "registro duplicado": 409,
  "no encontrado": 404,
  "permisos insuficientes": 403,
  "error interno del servidor": 500,
  "error de base de datos": 500,
  "error de configuración": 500,
  "error al resolver el emprendimiento": 500,
};

// Mensajes de backend con palabras de programador, con lo que quieren decir.
const TECNICOS_DE_BACKEND = [
  [/x-business-id/i, "Elegí con qué emprendimiento querés trabajar y probá de nuevo."],
  [
    /referencia inválida/i,
    "Uno de los datos ya no existe (por ejemplo, un producto o un cliente que se borró). Actualizá la pantalla y probá de nuevo.",
  ],
  [/ruta no encontrada/i, "Esto todavía no está disponible en el servidor."],
  [/stock en negativo/i, "No se puede: el stock quedaría en negativo. Revisá la cantidad."],
  [/transición de estado no permitida/i, "Ese cambio de etapa no se puede hacer desde acá."],
];

// Un texto de backend se muestra tal cual si está en castellano y sin palabras técnicas. Los de Zod sin mensaje propio
// llegan en inglés ("Invalid uuid", "Expected number, received string").
const pareceTecnico = (texto) =>
  /^(invalid|expected|required|string must|number must|array must)/i.test(texto) || /purchaseStatus|endpoint|uuid|token/i.test(texto);

// El texto, si se puede mostrar tal cual; si no, la alternativa. También lo usan los formularios para el mensaje de
// cada campo (lib/erroresDeFormulario.js).
export function mensajeLegible(texto, alternativa) {
  const limpio = typeof texto === "string" ? texto.trim() : "";
  return limpio && !pareceTecnico(limpio) ? limpio : alternativa;
}

// El primer motivo concreto de un 400 con details ({ campo: ["mensaje"] }), ej. "Revisá el teléfono: faltan dígitos".
function primerMotivo(details) {
  if (!details || typeof details !== "object") return null;
  for (const mensajes of Object.values(details)) {
    const motivo = mensajeLegible([].concat(mensajes)[0], null);
    if (motivo) return motivo;
  }
  return null;
}

// Qué decir cuando la API responde con error. El mensaje de backend va tal cual cuando ya explica qué pasó (ej.
// "WhatsApp no deja responder: pasaron más de 24 horas…" o "Cliente no encontrado"); si es general o técnico, va uno
// propio según el código.
function mensajeDeError(estado, datos) {
  // 401 y 500: siempre el propio (los de backend son técnicos: "Token inválido o expirado", "Error de base de datos").
  if (estado === 401 || estado === 500) return MENSAJES_POR_ESTADO[estado];
  const deBackend = typeof datos?.error === "string" ? datos.error.trim() : "";
  const tecnico = TECNICOS_DE_BACKEND.find(([patron]) => patron.test(deBackend));
  if (tecnico) return tecnico[1];
  const motivo = estado === 400 ? primerMotivo(datos?.details) : null;
  const generico = GENERICOS_DE_BACKEND[deBackend.toLowerCase()];
  if (generico) return motivo ?? MENSAJES_POR_ESTADO[generico];
  const propio = MENSAJES_POR_ESTADO[estado] ?? (estado >= 500 ? MENSAJES_POR_ESTADO[503] : null);
  return mensajeLegible(deBackend, null) ?? motivo ?? propio ?? `Algo no salió bien (código ${estado}). Probá de nuevo en unos minutos.`;
}

async function obtenerToken() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession(); // Supabase lo renueva solo si está por vencer
  return data.session?.access_token ?? null;
}

// opciones.emprendimientoId: para forzar uno distinto del activo (ej. justo al elegirlo).
async function pedir(metodo, ruta, { body, emprendimientoId } = {}) {
  const token = await obtenerToken();
  const activo = emprendimientoId ?? leerEmprendimientoActivo();
  let respuesta;
  try {
    respuesta = await fetch(`${URL_API}${ruta}`, {
      method: metodo,
      headers: {
        "Content-Type": "application/json",
        ...(token && { Authorization: `Bearer ${token}` }),
        // Backend: con más de un emprendimiento hay que indicar cuál (si no, responde 400).
        ...(activo && { "X-Business-Id": activo }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw errorDeConexion(); // sin internet, o el servidor no contestó (caído o arrancando)
  }

  const datos = await respuesta.json().catch(() => null);
  // Sesión vencida o inválida en medio del uso (#184): se avisa a SesionContext, que cierra la sesión y lleva a
  // /acceso con "Tu sesión venció". Si no, la pantalla seguiría abierta sin poder guardar nada.
  if (respuesta.status === 401 && typeof window !== "undefined") window.dispatchEvent(new Event(EVENTO_SESION_VENCIDA));
  if (!respuesta.ok) {
    throw new ErrorDeApi(mensajeDeError(respuesta.status, datos), respuesta.status, datos?.details, datos);
  }
  return datos;
}

export const api = {
  get: (ruta, opciones) => pedir("GET", ruta, opciones),
  post: (ruta, body, opciones) => pedir("POST", ruta, { ...opciones, body }),
  patch: (ruta, body, opciones) => pedir("PATCH", ruta, { ...opciones, body }),
};
