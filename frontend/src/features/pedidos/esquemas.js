// Reglas del formulario de nuevo pedido (#56, #57). Datos mínimos: docs/decisiones.md §3 y
// docs/pantallas-y-rutas.md (al menos un ítem, tipo de entrega y fecha prevista obligatorios; observaciones
// opcional). Cliente nuevo: nombre y WhatsApp obligatorios, como quedó en #51 y en docs/contratos.md
// (el teléfono se guarda con 8 a 15 dígitos).
import { z } from "zod";
import { TOPES } from "@/services/catalogo";

// Tope de backend para la cantidad por ítem (docs/contratos.md, sección 3).
export const CANTIDAD_MAXIMA = TOPES.unidades;
const TELEFONO_MINIMO = 8;
const TELEFONO_MAXIMO = 15;

const item = z.object({
  varianteId: z.string(),
  cantidad: z
    .number({ error: "Indicá la cantidad." })
    .int({ error: "Usá un número entero." })
    .min(1, { error: "Tiene que ser al menos 1." })
    .max(CANTIDAD_MAXIMA, { error: `Hasta ${CANTIDAD_MAXIMA.toLocaleString("es-AR")} por producto.` }),
});

// Entrega: las mismas reglas al crear el pedido y al editarlo después (#74).
const camposEntrega = {
  modalidadEntrega: z.enum(["retiro", "envio"], { error: "Elegí cómo se entrega." }),
  fechaPrevista: z.string().min(1, { error: "Indicá para cuándo es el pedido." }),
  direccion: z.string().trim().max(160, { error: "Usá hasta 160 caracteres." }),
  observaciones: z.string().trim().max(300, { error: "Usá hasta 300 caracteres." }),
};

const digitosDe = (telefono) => (telefono ?? "").replace(/\D/g, "").length;
const esClienteNuevo = ({ value }) => value?.modoCliente === "nuevo";

function revisarFecha(datos, ctx) {
  if (datos.fechaPrevista && Number.isNaN(new Date(datos.fechaPrevista).getTime())) {
    ctx.addIssue({ code: "custom", message: "Revisá la fecha.", path: ["fechaPrevista"] });
  }
}

// Nuevo pedido: el día y el horario van en dos campos, como en el nuevo diseño, y se juntan al guardar
// ("2026-11-27" + "18:00" → "2026-11-27T18:00", en hora local).
export const fechaYHora = ({ fecha, hora }) => `${fecha}T${hora}`;

export const esquemaPedido = z
  .object({
    // "existente": se elige de la lista. "nuevo": alta rápida con nombre y WhatsApp.
    modoCliente: z.enum(["existente", "nuevo"]),
    clienteId: z.string(),
    clienteNombre: z.string().trim().max(60, { error: "Usá hasta 60 caracteres." }),
    clienteTelefono: z.string().trim().max(30, { error: "Revisá el número." }),
    items: z.array(item).min(1, { error: "Agregá al menos un producto al pedido." }),
    modalidadEntrega: camposEntrega.modalidadEntrega,
    fecha: z.string().min(1, { error: "Indicá el día." }),
    hora: z.string().min(1, { error: "Indicá el horario." }),
    direccion: camposEntrega.direccion,
    observaciones: camposEntrega.observaciones,
    origen: z.enum(["manual", "whatsapp", "instagram"]),
    cobro: z.enum(["pendiente", "pagado"]),
  })
  .superRefine((pedido, ctx) => {
    if (pedido.modoCliente === "existente" && !pedido.clienteId) {
      ctx.addIssue({ code: "custom", message: "Elegí un cliente de la lista o cargá uno nuevo.", path: ["clienteId"] });
    }
    if (Number.isNaN(new Date(fechaYHora(pedido)).getTime())) {
      ctx.addIssue({ code: "custom", message: "Revisá la fecha.", path: ["fecha"] });
    }
  })
  // Cliente nuevo. Zod 4 saltea los refine mientras otro campo tenga errores (ej. todavía sin productos);
  // con `when` se revisan igual, así el aviso aparece al salir del campo y no recién al final.
  .refine((p) => (p.clienteNombre ?? "").trim().length >= 2, { message: "Contanos el nombre del cliente.", path: ["clienteNombre"], when: esClienteNuevo })
  .refine((p) => digitosDe(p.clienteTelefono) > 0, { message: "Necesitamos su WhatsApp para guardar el cliente.", path: ["clienteTelefono"], when: esClienteNuevo })
  .refine(
    (p) => {
      const digitos = digitosDe(p.clienteTelefono);
      return digitos === 0 || (digitos >= TELEFONO_MINIMO && digitos <= TELEFONO_MAXIMO);
    },
    { message: "Revisá el número: va con código de área (de 8 a 15 dígitos).", path: ["clienteTelefono"], when: esClienteNuevo },
  );

// Editar la entrega de un pedido ya cargado (#74, #118).
export const esquemaEntrega = z.object(camposEntrega).superRefine(revisarFecha);

// ¿El alta rápida tiene lo mínimo? (para el resumen "lo que falta" del formulario)
export const telefonoCompleto = (telefono) => digitosDe(telefono) >= TELEFONO_MINIMO;
