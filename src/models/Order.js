// Referencia de la tabla 'orders' (ver diccionario de datos)
class Order {
  constructor(data) {
    this.id = data.id;
    this.businessId = data.businessId;
    this.clientId = data.clientId;
    this.status = data.status;
    this.origin = data.origin;
    this.whatsappMessageId = data.whatsappMessageId;
    this.purchaseStatus = data.purchaseStatus;
    this.total = data.total;
    this.createdAt = data.createdAt;
  }

  static statuses = ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'DELIVERED', 'CANCELLED'];
  static origins = ['WEB', 'WHATSAPP', 'INSTAGRAM'];
  static paymentStatuses = ['PENDING', 'PAID'];
}

module.exports = Order;