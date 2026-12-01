// Referencia de la tabla 'business'
// Linkea con public.users mediante userId (configurado por trigger handle_new_user)
class Business {
  constructor(data) {
    this.id = data.id;
    this.name = data.name;
    this.slug = data.slug;
    this.createdAt = data.createdAt;
    this.isActive = data.isActive;
    this.userId = data.userId;
  }
}

module.exports = Business;