const { AppError } = require('../middlewares/errorHandler');

// Crea un producto junto con sus variantes.
// Todo producto necesita al menos una variante (si no tiene variantes reales,
// se guarda una variante "Universal").
async function createProduct(businessId, body, supabaseClient) {
  const { name, description, imageUrl, variants } = body;

  const { data: product, error: productError } = await supabaseClient
    .from('products')
    .insert({ businessId, name, description, imageUrl, isActive: true })
    .select()
    .single();

  if (productError) throw new AppError(productError.message, 500);

  const rows = variants.map((v) => ({ ...v, productId: product.id }));
  const { data: variantsCreated, error: variantsError } = await supabaseClient
    .from('productVariants')
    .insert(rows)
    .select();

  if (variantsError) {
    await supabaseClient.from('products').delete().eq('id', product.id);
    throw new AppError(variantsError.message, 500);
  }

  return { ...product, productVariants: variantsCreated };
}

module.exports = { createProduct };