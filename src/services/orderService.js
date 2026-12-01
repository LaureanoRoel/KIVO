const { AppError } = require('../middlewares/errorHandler');

// Crea un pedido con uno o varios ítems. No toca el stock todavía:
// el stock se descuenta al confirmar (ver confirmOrder).
async function createOrder(businessId, body, supabaseClient) {
  const {
    clientId,
    items,
    origin = 'WEB',
    whatsappId = null,
    deliveryMode = null,
    expectedDate = null,
    address = null,
    notes = null,
  } = body;

  const productVariantIds = items.map((i) => i.productVariantId);
  const { data: variants, error: variantsError } = await supabaseClient
    .from('productVariants')
    .select('id, price, products!inner(businessId)')
    .in('id', productVariantIds)
    .eq('products.businessId', businessId);

  if (variantsError) throw new AppError(variantsError.message, 500);
  if (!variants || variants.length !== new Set(productVariantIds).size) {
    throw new AppError('Alguna variante no existe o no pertenece a este emprendimiento', 400);
  }

  const priceByVariant = Object.fromEntries(variants.map((v) => [v.id, Number(v.price)]));
  const total = items.reduce((acc, i) => acc + priceByVariant[i.productVariantId] * i.quantity, 0);

  const { data: order, error: orderError } = await supabaseClient
    .from('orders')
    .insert({
      businessId,
      // Nota: la columna en DB es "clientsId" (camelCase con 's')
      clientsId: clientId || null,
      status: 'PENDING',
      origin,
      whatsappMessageId: whatsappId,
      purchaseStatus: 'PENDING',
      total,
      deliveryMode,
      expectedDate,
      address,
      notes,
    })
    .select()
    .single();

  if (orderError) {
    // El webhook de WhatsApp puede reintentar el mismo evento: si
    // whatsappId ya existe, esto evita el pedido duplicado.
    if (orderError.code === '23505') {
      throw new AppError('Este pedido ya fue recibido (mensaje duplicado)', 409);
    }
    throw new AppError(orderError.message, 500);
  }

  const orderItems = items.map((i) => ({
    orderId: order.id,
    productVariantId: i.productVariantId,
    quantity: i.quantity,
    unitPrice: priceByVariant[i.productVariantId],
  }));

  const { error: itemsError } = await supabaseClient.from('orderDetail').insert(orderItems);

  if (itemsError) {
    await supabaseClient.from('orders').delete().eq('id', order.id);
    throw new AppError(itemsError.message, 500);
  }

  return order;
}

// Confirma el pedido mediante función de Postgres. La función descuenta el
// stock (incluso negativo para productos a pedido) y registra el movimiento.
// Después de confirmar, verifica items con stock bajo para alertar al emprendedor.
async function confirmOrder(orderId, businessId, supabaseClient) {
  const { data: order, error: findError } = await supabaseClient
    .from('orders')
    .select('id')
    .eq('id', orderId)
    .eq('businessId', businessId)
    .maybeSingle();

  if (findError) throw new AppError(findError.message, 500);
  if (!order) throw new AppError('Pedido no encontrado', 404);

  // NOTA: el nombre de la función es confirmar_pedido (español), el parámetro es p_order_id (inglés)
  const { data, error } = await supabaseClient.rpc('confirmar_pedido', {
    p_order_id: orderId,
  });

  if (error) {
    throw new AppError(error.message, 500);
  }

  // Verificar items con stock bajo después de confirmar
  const { data: lowStockItems, error: lowStockError } = await supabaseClient
    .rpc('fn_items_bajo_stock', { p_order_id: orderId });

  if (lowStockError) {
    // No es bloqueante: registrar pero no fallar la confirmación
    console.warn('Error al verificar stock bajo:', lowStockError.message);
  }

  return { ...data, lowStockAlert: lowStockItems || [] };
}

async function cancelOrder(orderId, businessId, supabaseClient) {
  const { data: order, error: findError } = await supabaseClient
    .from('orders')
    .select('id')
    .eq('id', orderId)
    .eq('businessId', businessId)
    .maybeSingle();

  if (findError) throw new AppError(findError.message, 500);
  if (!order) throw new AppError('Pedido no encontrado', 404);

  // NOTA: el nombre de la función es cancelar_pedido (español), el parámetro es p_order_id (inglés)
  const { data, error } = await supabaseClient.rpc('cancelar_pedido', {
    p_order_id: orderId,
  });

  if (error) throw new AppError(error.message, 400);

  return data;
}

module.exports = { createOrder, confirmOrder, cancelOrder };