// Reglas del formulario de cliente (Zod 4), con los largos del contrato (docs/contratos.md, "1. Clientes"):
// nombre (hasta 150) y WhatsApp (de 8 a 15 dígitos, mejor con código de país y de área) obligatorios;
// dirección (hasta 300) y observaciones (hasta 500), opcionales. Es lo que pide el MVP para un cliente.
import { z } from "zod";

const digitos = (texto) => (texto ?? "").replace(/\D/g, "").length;

export const esquemaCliente = z.object({
  nombre: z.string().trim().min(2, { error: "Contanos cómo se llama." }).max(150, { error: "Usá hasta 150 caracteres." }),
  telefono: z
    .string()
    .refine((texto) => digitos(texto) > 0, { error: "Necesitamos su WhatsApp." })
    .refine(
      (texto) => {
        const cantidad = digitos(texto);
        return cantidad === 0 || (cantidad >= 8 && cantidad <= 15);
      },
      { error: "Revisá el número: va con código de país y de área (de 8 a 15 dígitos)." },
    ),
  direccion: z.string().trim().max(300, { error: "Usá hasta 300 caracteres." }),
  notas: z.string().trim().max(500, { error: "Usá hasta 500 caracteres." }),
});
