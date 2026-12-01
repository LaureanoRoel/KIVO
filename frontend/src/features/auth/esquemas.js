// Reglas de los formularios de acceso (Zod 4). Los mensajes guían, no culpan (docs/decisiones.md §10).
import { z } from "zod";

const correo = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Ingresá un correo válido, por ejemplo nombre@email.com." }));

export const esquemaIngreso = z.object({
  correo,
  contrasena: z.string().min(1, { error: "Ingresá tu contraseña." }),
});

// Datos mínimos del emprendimiento (#17). Los usan el registro y la edición en Perfil.
export const datosEmprendimiento = z.object({
  nombre: z
    .string()
    .trim()
    .min(1, { error: "Contanos cómo se llama tu emprendimiento." })
    .max(60, { error: "Usá hasta 60 caracteres." }),
  // Se guardan solo los dígitos: "11 4567-8901" → "1145678901".
  whatsapp: z
    .string()
    .transform((valor) => valor.replace(/\D/g, ""))
    .pipe(
      z
        .string()
        .min(1, { error: "Necesitamos tu WhatsApp para que te lleguen los pedidos." })
        .min(10, { error: "Revisá el número: va con código de área, sin 0 ni 15." })
        .max(13, { error: "Revisá el número: parece tener dígitos de más." }),
    ),
  modalidadesEntrega: z
    .array(z.enum(["retiro", "envio"]))
    .min(1, { error: "Elegí al menos una forma de entrega." }),
});

// Contraseña nueva (registro y "recuperar contraseña"): las mismas reglas en los dos lugares.
const contrasenaNueva = z.string().min(8, { error: "Usá al menos 8 caracteres." });
const coinciden = (datos) => datos.contrasena === datos.repetirContrasena;
const errorNoCoinciden = { error: "Las contraseñas no coinciden.", path: ["repetirContrasena"] };

// Registro: solo la cuenta. El emprendimiento se pide después, en /onboarding (pedido del equipo,
// 2026-10-25: "al crear el usuario, que después te pida la empresa").
export const esquemaRegistro = z
  .object({
    nombre: z
      .string()
      .trim()
      .min(2, { error: "Contanos cómo te llamás." })
      .max(60, { error: "Usá hasta 60 caracteres." }),
    correo,
    contrasena: contrasenaNueva,
    repetirContrasena: z.string(),
  })
  .refine(coinciden, errorNoCoinciden);

// Recuperar la contraseña: 1) el correo; 2) la contraseña nueva, al volver del link del mail.
export const esquemaRecuperar = z.object({ correo });

export const esquemaNuevaContrasena = z
  .object({ contrasena: contrasenaNueva, repetirContrasena: z.string() })
  .refine(coinciden, errorNoCoinciden);
