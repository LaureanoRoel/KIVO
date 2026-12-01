// Referencia de la tabla 'productVariants'. Todo producto tiene al menos
// una variante (si no tiene variantes reales, se guarda como "Universal").
class ProductVariant {
  constructor(data) {
    this.id = data.id;
    this.productId = data.productId;
    this.name = data.name;
    this.description = data.description;
    this.price = data.price;
    this.stock = data.stock;
    this.minimumStock = data.minimumStock;
    this.brand = data.brand;
    this.sku = data.sku;
    this.attributes = data.attributes;
    this.createdAt = data.createdAt;
    this.isActive = data.isActive;
  }
}

module.exports = ProductVariant;