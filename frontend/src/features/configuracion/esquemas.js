// Configuración del emprendimiento (#17, #22): los mismos datos mínimos del registro
// + los opcionales (logo y texto de saludo).
import { z } from "zod";
import { datosEmprendimiento } from "@/features/auth/esquemas";

export const esquemaConfiguracion = datosEmprendimiento.extend({
  textoSaludo: z.string().trim().max(160, { error: "Usá hasta 160 caracteres." }),
  logoUrl: z.string().nullable(),
});

// Límite del logo: con datos simulados se guarda en el navegador, que tiene poco espacio.
export const LOGO_MAXIMO_KB = 300;
export const LOGO_TIPOS = ["image/jpeg", "image/png", "image/webp"];
