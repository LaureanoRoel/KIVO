// Referencia de la tabla 'clients'
class Customer {
  constructor(data) {
    this.id = data.id;
    this.businessId = data.businessId;
    this.name = data.name;
    this.phoneNumber = data.phoneNumber;
    this.createdAt = data.createdAt;
    this.address = data.address;
    this.notes = data.notes;
  }
}

module.exports = Customer;