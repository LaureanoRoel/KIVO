// Asistente IA en modo real: POST /api/assistant { message } (contrato del asistente, #216).
// Backend le pasa la pregunta a Gemini, ejecuta las consultas que pida (productos, clientes o pedidos) en Supabase
// con el emprendimiento activo y devuelve { type: "message", message } o { type: "data", results }.
// Los datos de Supabase no vuelven a Gemini. La traducción a la forma del front está en mapeos.js.
import { api, NoDisponible } from "@/services/api";
import { aRespuestaAsistente } from "@/services/mapeos";
import { ErrorDeRed } from "@/services/red";

export async function preguntarAlAsistente(emprendimientoId, pregunta) {
  let respuesta;
  try {
    respuesta = await api.post("/assistant", { message: pregunta }, { emprendimientoId });
  } catch (error) {
    // Sin conexión o sesión vencida: esos mensajes ya son amables.
    if (error instanceof ErrorDeRed || error.estado === 401) throw error;
    // 400 con details.message: lo que backend no aceptó del mensaje (vacío o de más de 2000 caracteres).
    const motivo = error.detalle?.message?.[0];
    if (error.estado === 400 && motivo) throw new Error(motivo);
    // Cualquier otra falla (500 de Gemini o de Supabase) puede traer un texto técnico: no se muestra tal cual.
    throw new Error("El asistente no pudo responder ahora. Probá de nuevo en unos minutos.");
  }

  const traducida = aRespuestaAsistente(respuesta);
  if (traducida) return traducida;
  // Otra forma (por ejemplo la primera versión, con { response }): si trae un texto, se muestra.
  const texto = respuesta?.response?.answer ?? respuesta?.response?.clarification ?? respuesta?.message;
  if (typeof texto === "string" && texto.trim()) return { tipo: "mensaje", texto };
  throw new NoDisponible("El asistente respondió, pero no pudimos leer la respuesta.");
}
