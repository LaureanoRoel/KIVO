import { z } from "zod";

// Los mismos topes que backend (inboxController): mensaje de 1 a 1000 caracteres y notas de hasta 2000.
export const MAXIMO_MENSAJE = 1000;
export const MAXIMO_NOTAS = 2000;

export const esquemaMensaje = z.object({
  mensaje: z
    .string()
    .trim()
    .min(1, { error: "Escribí un mensaje." })
    .max(MAXIMO_MENSAJE, { error: `Usá hasta ${MAXIMO_MENSAJE} caracteres.` }),
});

export const esquemaNotas = z.object({
  notas: z.string().max(MAXIMO_NOTAS, { error: `Usá hasta ${MAXIMO_NOTAS} caracteres.` }),
});
