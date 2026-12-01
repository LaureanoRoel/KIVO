// Cómo se muestra cada cosa de la Bandeja de WhatsApp.
import { formatearDia, formatearHora } from "@/lib/formato";

// Etapa del contacto, como un embudo de ventas (contacts.stage en backend). Sin rojo, amarillo ni verde: esos quedan
// para atrasos, cobros y stock. Los mismos pares de color que las etapas del pedido (todos pasan 4,5:1).
export const ETAPAS_CONTACTO = {
  nuevo: { etiqueta: "Nuevo", clases: "bg-recibido text-recibido-texto" },
  en_conversacion: { etiqueta: "En conversación", clases: "bg-preparacion text-preparacion-texto" },
  interesado: { etiqueta: "Interesado", clases: "bg-listo text-listo-texto" },
  cliente: { etiqueta: "Cliente", clases: "bg-menta text-menta-texto" },
  perdido: { etiqueta: "Perdido", clases: "bg-entregado text-entregado-texto" },
};
export const ORDEN_ETAPAS = ["nuevo", "en_conversacion", "interesado", "cliente", "perdido"];

// WhatsApp deja escribirle texto libre al cliente hasta 24 h después de su último mensaje.
const VENTANA_MS = 24 * 60 * 60 * 1000;
export const puedeResponder = (conversacion, ahora = Date.now()) =>
  Boolean(conversacion.ultimoDelClienteEn) && ahora - new Date(conversacion.ultimoDelClienteEn).getTime() < VENTANA_MS;

// "5491151209900" → "+54 9 11 5120-9900" (celular de Argentina); cualquier otro, con el + adelante.
export function formatearTelefono(telefono) {
  const digitos = (telefono ?? "").replace(/\D/g, "");
  if (digitos.length === 13 && digitos.startsWith("549")) return `+54 9 ${digitos.slice(3, 5)} ${digitos.slice(5, 9)}-${digitos.slice(9)}`;
  return digitos ? `+${digitos}` : "";
}

export const nombreDe = (contacto) => contacto.nombre?.trim() || formatearTelefono(contacto.telefono) || "Sin nombre";

// Hora si es de hoy; si no, "Ayer" o "24 nov."
export const cuando = (fechaIso) => (formatearDia(fechaIso) === "Hoy" ? formatearHora(fechaIso) : formatearDia(fechaIso));

// Quién escribió, para las burbujas y la vista previa de la lista.
export const AUTORES = { cliente: null, ia: "IA", vos: "Vos" };
export function vistaPrevia(mensaje) {
  if (!mensaje) return "Sin mensajes";
  const quien = AUTORES[mensaje.autor];
  return `${quien ? `${quien}: ` : ""}${mensaje.texto || "Mensaje sin texto (foto, audio u otro archivo)"}`;
}
