// Reglas de clientes que comparten el modo de prueba (clientes-mock.js) y la API (clientes-api.js).
// Contrato: docs/contratos.md (raíz del repo), sección "1. Clientes".

// El teléfono se guarda solo con dígitos, como lo guarda backend: "+54 9 11 5555-0101" → "5491155550101".
export const soloDigitos = (texto) => (texto ?? "").replace(/\D/g, "");

// Ese WhatsApp ya es de otro cliente del emprendimiento (backend responde 409).
// existente: ese cliente, para ofrecer cargar el pedido a su nombre; null si no se pudo encontrar.
export class ClienteDuplicado extends Error {
  constructor(existente) {
    super(
      existente
        ? `Ese WhatsApp ya es de ${existente.nombre}.`
        : "Ese WhatsApp ya es de otro cliente. Buscalo en “Cliente guardado”.",
    );
    this.name = "ClienteDuplicado";
    this.existente = existente;
  }
}
