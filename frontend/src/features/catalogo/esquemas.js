// Reglas del formulario de producto (#33, #34, #35). Los números llegan como number gracias a
// `valueAsNumber` de React Hook Form; un campo vacío llega como NaN y muestra el mensaje de "vacío".
import { z } from "zod";
import { MOTIVOS_AJUSTE, TOPES } from "@/services/catalogo";

const miles = (numero) => numero.toLocaleString("es-AR");

const entero = (siVacio) =>
  z
    .number({ error: siVacio })
    .int({ error: "Usá un número entero, sin decimales." })
    .min(0, { error: "No puede ser negativo." })
    .max(TOPES.unidades, { error: `Hasta ${miles(TOPES.unidades)} unidades.` });

const variante = z.object({
  id: z.string().optional(),
  nombreVariante: z.string().trim().max(40, { error: "Usá hasta 40 caracteres." }),
  precio: z
    .number({ error: "Ingresá el precio." })
    .positive({ error: "El precio tiene que ser mayor a 0." })
    .max(TOPES.precio, { error: `El precio puede ser de hasta $ ${miles(TOPES.precio)}.` })
    // La base guarda el precio con 2 decimales: más que eso se redondearía sin avisar.
    .refine((precio) => Math.abs(precio * 100 - Math.round(precio * 100)) < 1e-6, { error: "Usá hasta 2 decimales (centavos)." }),
  stockDisponible: entero("Ingresá el stock (puede ser 0)."),
  // La "alarma": cuando el stock llega a este número, avisa en Inicio y Notificaciones.
  stockMinimo: entero("Ingresá desde cuántas unidades avisarte (puede ser 0)."),
});

export const esquemaProducto = z
  .object({
    nombre: z
      .string()
      .trim()
      .min(1, { error: "Contanos cómo se llama el producto." })
      .max(60, { error: "Usá hasta 60 caracteres." }),
    descripcion: z.string().trim().max(500, { error: "Usá hasta 500 caracteres." }),
    // Foto: la guardada (URL) y la nueva elegida (File). Se revisan al elegirla (FormularioProducto).
    imagenUrl: z.string().nullable().optional(),
    imagenArchivo: z.any().optional(),
    tieneVariantes: z.boolean(),
    variantes: z.array(variante).min(1),
  })
  // Con variantes, cada una necesita un nombre y no se pueden repetir (#33).
  .superRefine((producto, ctx) => {
    if (!producto.tieneVariantes) return;
    const vistos = new Set();
    producto.variantes.forEach((v, indice) => {
      const nombre = v.nombreVariante.toLowerCase();
      const path = ["variantes", indice, "nombreVariante"];
      if (!nombre) ctx.addIssue({ code: "custom", message: "Poné un nombre, por ejemplo “Talle M”.", path });
      else if (vistos.has(nombre)) ctx.addIssue({ code: "custom", message: "Ya hay otra variante con este nombre.", path });
      vistos.add(nombre);
    });
  });

export const varianteVacia = () => ({ nombreVariante: "", precio: NaN, stockDisponible: 0, stockMinimo: 0 });

// --- Ajuste de stock con motivo (#93) ---------------------------------------------------------------
// En cada variante se escribe "cuántas entraron" (reposición, producción, devolución), "cuántas salieron"
// (pérdida) o "cuántas hay ahora" (ajuste). Esto lo pasa al movimiento con signo que se guarda.
export function diferenciaDe(motivo, valor, stockActual) {
  const { sentido } = MOTIVOS_AJUSTE[motivo];
  if (sentido === "entrada") return valor;
  if (sentido === "salida") return -valor;
  return valor - stockActual;
}

// Se arma con las variantes del producto para poder avisar si una pérdida supera lo que hay.
export function esquemaAjuste(variantes) {
  return z
    .object({
      motivo: z.enum(Object.keys(MOTIVOS_AJUSTE), { error: "Elegí qué pasó con el stock." }),
      cantidades: z.array(entero("Ingresá un número (puede ser 0).")),
    })
    .superRefine(({ motivo, cantidades }, ctx) => {
      if (MOTIVOS_AJUSTE[motivo].sentido !== "salida") return;
      cantidades.forEach((valor, indice) => {
        const { stockDisponible } = variantes[indice];
        if (valor > stockDisponible) {
          ctx.addIssue({ code: "custom", message: `Solo hay ${stockDisponible}.`, path: ["cantidades", indice] });
        }
      });
    });
}
