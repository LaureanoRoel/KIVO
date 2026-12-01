const { z } = require('zod');

const itemSchema = z.object({
  productVariantId: z.string().uuid('productVariantId debe ser un UUID válido'),
  quantity: z.number().int().min(1, 'La cantidad mínima es 1'),
});

const orderSchema = z.object({
  clientId: z.string().uuid().nullable().optional(),
  items: z.array(itemSchema).min(1, 'El pedido necesita al menos un ítem'),
  origin: z.enum(['WEB', 'WHATSAPP', 'INSTAGRAM']).default('WEB'),
  whatsappId: z.string().nullable().optional(),
  deliveryMode: z.enum(['retiro', 'envio']).nullable().optional(),
  expectedDate: z.coerce.date().nullable().optional(),
  address: z.string().trim().max(300, 'Usá hasta 300 caracteres').nullable().optional(),
  notes: z.string().trim().max(500, 'Usá hasta 500 caracteres').nullable().optional(),
});

// Completa datos de entrega que el pedido no tenía al crearse (ej: llegó
// por WhatsApp sin dirección y se completa después). No toca items, status
// ni total — para eso están /confirm, /cancel, /status y /payment.
const orderDetailsSchema = z
  .object({
    deliveryMode: z.enum(['retiro', 'envio']).nullable().optional(),
    expectedDate: z.coerce.date().nullable().optional(),
    address: z.string().trim().max(300, 'Usá hasta 300 caracteres').nullable().optional(),
    notes: z.string().trim().max(500, 'Usá hasta 500 caracteres').nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Mandá al menos un campo para actualizar',
  });

// Solo las transiciones que NO tocan stock: PENDING->IN_PROGRESS pasa por
// /confirm (confirmar_pedido) y ->CANCELLED pasa por /cancel (cancelar_pedido).
// Si este schema aceptara esos valores, alguien podría cambiarle el estado
// a un pedido por acá y saltearse el movimiento de stock correspondiente.
const orderStatusSchema = z.object({
  status: z.enum(['COMPLETED', 'DELIVERED']),
});

const paymentStatusSchema = z.object({
  purchaseStatus: z.enum(['PENDING', 'PAID']),
});

const variantSchema = z.object({
  name: z.string().min(1, 'Nombre requerido').max(150),
  description: z.string().optional(),
  price: z.number().positive('El precio debe ser positivo'),
  stock: z.number().int().min(0, 'El stock no puede ser negativo').default(0),
  minimumStock: z.number().int().min(0, 'El stock mínimo no puede ser negativo').default(0),
  brand: z.string().optional(),
  sku: z.string().optional(),
  attributes: z.record(z.any()).default({}),
});

// imageUrl: la URL pública de la imagen en el bucket product-images. Acá solo se
// valida que sea texto; que sea de ESTE emprendimiento lo comprueba
// checkProductImage (validateImageUrl.js), porque necesita req.businessId.
const imageUrlSchema = z.string().trim().max(500, 'Usá hasta 500 caracteres');

const productSchema = z.object({
  name: z.string().min(1, 'Nombre requerido').max(150),
  description: z.string().optional(),
  imageUrl: imageUrlSchema.optional(),
  variants: z
    .array(variantSchema)
    .min(1, 'El producto necesita al menos una variante'),
});

// Edición de un producto (PATCH): solo estos campos, todos opcionales, pero al menos uno.
// Cualquier otro campo (businessId, id, createdAt...) se descarta. imageUrl acepta null
// para quitar la imagen.
const productUpdateSchema = z
  .object({
    name: z.string().trim().min(1, 'Nombre requerido').max(150),
    description: z.string().nullable(),
    category: z.string().nullable(),
    isActive: z.boolean(),
    imageUrl: imageUrlSchema.nullable(),
  })
  .partial()
  .refine((d) => Object.keys(d).length > 0, 'Mandá al menos un campo para actualizar');

const stockAdjustmentSchema = z.object({
  quantity: z.number().int().refine((v) => v !== 0, 'La cantidad no puede ser 0'),
  type: z.enum(['RESTOCK', 'PRODUCTION', 'LOSS', 'RETURN', 'ADJUSTMENT', 'SALE']),
});

// Registro de un emprendimiento (#17). whatsapp se guarda solo con dígitos
// (mismo criterio que usa Frontend en sus mocks).
const businessSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Contanos cómo se llama tu emprendimiento')
    .max(150, 'Usá hasta 150 caracteres'),
  whatsapp: z
    .string()
    .transform((v) => v.replace(/\D/g, ''))
    .pipe(z.string().min(10, 'Revisá el número: va con código de área').max(13))
    .optional(),
  deliveryModes: z
    .array(z.enum(['retiro', 'envio']))
    .min(1, 'Elegí al menos una forma de entrega')
    .optional(),
  logoUrl: z.string().url().nullable().optional(),
  greetingMessage: z.string().max(500).optional(),
});

// Edición (PATCH): mismos campos que el alta, todos opcionales, pero al menos uno.
// No se puede cambiar el slug desde acá: es parte del link público.
const businessUpdateSchema = businessSchema
  .partial()
  .refine((d) => Object.keys(d).length > 0, 'Mandá al menos un campo para actualizar');
// Clientes (#clients). El teléfono se guarda solo con dígitos (mismo criterio
// que business.whatsapp) para que la búsqueda y el cruce con WhatsApp funcionen.
const clientSchema = z.object({
  name: z
    .string({ error: 'El nombre es obligatorio' })
    .trim()
    .min(1, 'El nombre es obligatorio')
    .max(150, 'Usá hasta 150 caracteres'),
  phoneNumber: z
    .string({ error: 'El teléfono es obligatorio' })
    .transform((v) => v.replace(/\D/g, ''))
    .pipe(z.string().min(8, 'Revisá el teléfono: faltan dígitos').max(15, 'Revisá el teléfono: tiene demasiados dígitos')),
  address: z.string().trim().max(300, 'Usá hasta 300 caracteres').nullable().optional(),
  notes: z.string().trim().max(500, 'Usá hasta 500 caracteres').nullable().optional(),
});

// Edición (PATCH): mismos campos, todos opcionales, pero al menos uno.
const clientUpdateSchema = clientSchema
  .partial()
  .refine((d) => Object.keys(d).length > 0, 'Mandá al menos un campo para actualizar');

  const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const flat = result.error.flatten();
    return res.status(400).json({
      error: flat.formErrors[0] || 'Datos inválidos',
      details: flat.fieldErrors,
    });
  }
  req.body = result.data;
  next();
};
module.exports = {
  validateOrder: validate(orderSchema),
  validateOrderDetails: validate(orderDetailsSchema),
  validateOrderStatus: validate(orderStatusSchema),
  validatePaymentStatus: validate(paymentStatusSchema),
  validateProduct: validate(productSchema),
  validateProductUpdate: validate(productUpdateSchema),
  validateStockAdjustment: validate(stockAdjustmentSchema),
  validateBusiness: validate(businessSchema),
  validateBusinessUpdate: validate(businessUpdateSchema),
  validateClient: validate(clientSchema),
  validateClientUpdate: validate(clientUpdateSchema),
  };