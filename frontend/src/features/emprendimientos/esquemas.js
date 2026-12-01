// Reglas de la tarjeta de "Configuración inicial" (Zod 4): nombre, formas de entrega y, si se habilitan los
// pedidos por WhatsApp, el número. Nombre y entrega usan las mismas reglas que el resto de la app (#17).
// El WhatsApp es opcional acá: el diseño deja "activarlo ahora o más adelante" y backend lo acepta vacío al crear.
import { z } from "zod";
import { datosEmprendimiento } from "@/features/auth/esquemas";

const digitos = (texto) => texto.replace(/\D/g, "");
// Zod saltea los refine del objeto mientras otro campo tenga errores; con when corren igual, así el aviso del
// número aparece al salir del campo aunque el nombre todavía esté vacío.
const conWhatsapp = ({ value }) => value?.conWhatsapp === true;

export const esquemaTarjetaEmprendimiento = z
  .object({
    nombre: datosEmprendimiento.shape.nombre,
    modalidadesEntrega: datosEmprendimiento.shape.modalidadesEntrega,
    conWhatsapp: z.boolean(),
    whatsapp: z.string(),
  })
  .refine((datos) => digitos(datos.whatsapp).length > 0, {
    error: "Escribí el número o desactivá los pedidos por WhatsApp.",
    path: ["whatsapp"],
    when: conWhatsapp,
  })
  .refine(
    (datos) => {
      const cantidad = digitos(datos.whatsapp).length;
      return cantidad === 0 || (cantidad >= 10 && cantidad <= 13);
    },
    { error: "Revisá el número: va con código de área, sin 0 ni 15.", path: ["whatsapp"], when: conWhatsapp },
  )
  // Lo que recibe el envío: el número solo con dígitos, o nada si no se habilitó WhatsApp.
  .transform(({ nombre, modalidadesEntrega, conWhatsapp: habilitado, whatsapp }) => ({
    nombre,
    modalidadesEntrega,
    whatsapp: habilitado ? digitos(whatsapp) : undefined,
  }));
