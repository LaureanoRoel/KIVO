// Referencia de la tabla 'products' (ver diccionario de datos)
class Product {
  constructor(data) {
    this.id = data.id;
    this.businessId = data.businessId;
    this.name = data.name;
    this.description = data.description;
    this.category = data.category;
    this.isActive = data.isActive;
    this.createdAt = data.createdAt;
  }
}

module.exports = Product;