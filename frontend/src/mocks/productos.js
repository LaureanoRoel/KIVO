// Catálogo de ejemplo del emprendimiento DEMO.
// Como en el diccionario de backend, el precio y el stock viven en las VARIANTES:
// un producto sin variantes tiene una sola, llamada "Universal".
export const productos = [
  { id: "prod-remera", emprendimientoId: "emp-demo", nombre: "Remera básica", descripcion: "Algodón peinado.", tieneVariantes: true, activo: true },
  { id: "prod-tote", emprendimientoId: "emp-demo", nombre: "Tote de lona", descripcion: "Lona de algodón natural.", tieneVariantes: false, activo: true },
  { id: "prod-buzo", emprendimientoId: "emp-demo", nombre: "Buzo clásico", descripcion: "Frisa invierno.", tieneVariantes: true, activo: true },
  { id: "prod-gorro", emprendimientoId: "emp-demo", nombre: "Gorro de lana", descripcion: "", tieneVariantes: false, activo: true },
  { id: "prod-botella", emprendimientoId: "emp-demo", nombre: "Botella térmica", descripcion: "Acero inoxidable, 750 ml.", tieneVariantes: false, activo: true },
  { id: "prod-funda", emprendimientoId: "emp-demo", nombre: "Funda de notebook", descripcion: "Neoprene.", tieneVariantes: true, activo: true },
  { id: "prod-portadoc", emprendimientoId: "emp-demo", nombre: "Portadocumentos", descripcion: "", tieneVariantes: false, activo: false },
];

export const variantes = [
  { id: "var-remera-s", productoId: "prod-remera", nombreVariante: "S", precio: 12000, stockDisponible: 8, stockMinimo: 3 },
  { id: "var-remera-m", productoId: "prod-remera", nombreVariante: "M", precio: 12000, stockDisponible: 2, stockMinimo: 5 },
  { id: "var-remera-l", productoId: "prod-remera", nombreVariante: "L", precio: 12000, stockDisponible: 0, stockMinimo: 3 },
  { id: "var-tote", productoId: "prod-tote", nombreVariante: "Universal", precio: 9500, stockDisponible: 1, stockMinimo: 4 },
  { id: "var-buzo-m", productoId: "prod-buzo", nombreVariante: "M", precio: 25000, stockDisponible: 6, stockMinimo: 2 },
  { id: "var-buzo-l", productoId: "prod-buzo", nombreVariante: "L", precio: 25000, stockDisponible: 2, stockMinimo: 3 },
  { id: "var-gorro", productoId: "prod-gorro", nombreVariante: "Universal", precio: 8000, stockDisponible: 15, stockMinimo: 5 },
  { id: "var-botella", productoId: "prod-botella", nombreVariante: "Universal", precio: 18000, stockDisponible: 0, stockMinimo: 2 },
  { id: "var-funda-13", productoId: "prod-funda", nombreVariante: '13"', precio: 16000, stockDisponible: 10, stockMinimo: 3 },
  { id: "var-funda-15", productoId: "prod-funda", nombreVariante: '15"', precio: 18000, stockDisponible: 4, stockMinimo: 3 },
  { id: "var-portadoc", productoId: "prod-portadoc", nombreVariante: "Universal", precio: 3400, stockDisponible: 12, stockMinimo: 3 },
];
