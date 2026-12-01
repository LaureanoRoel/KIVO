import { z } from "zod";

// El mismo tope que backend (validateAssistant): hasta 2000 caracteres.
export const MAXIMO_PREGUNTA = 2000;

export const esquemaPregunta = z.object({
  pregunta: z
    .string()
    .trim()
    .min(1, { error: "Escribí tu pregunta." })
    .max(MAXIMO_PREGUNTA, { error: `Usá hasta ${MAXIMO_PREGUNTA} caracteres.` }),
});
