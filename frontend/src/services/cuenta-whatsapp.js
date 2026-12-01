// Número de WhatsApp Business del emprendimiento (el que reciben los clientes): GET /api/inbox/account.
// En modo de ejemplo devuelve un número inventado. Si la API todavía no tiene la ruta, quien lo llama maneja el error.
import { api } from "@/services/api";
import { USAR_MOCKS } from "@/services/config";

// → { numero: "5491112345678" | null, activa: boolean }
export async function obtenerCuentaWhatsapp(emprendimientoId) {
  if (USAR_MOCKS) return { numero: "5491112345678", activa: true };
  const cuenta = await api.get("/inbox/account", { emprendimientoId });
  return { numero: cuenta?.displayPhoneNumber ?? null, activa: cuenta?.isActive === true };
}