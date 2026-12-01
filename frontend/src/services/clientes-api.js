// Clientes REALES con /api/clients (docs/contratos.md, sección "1. Clientes"). Cada cliente es de un
// emprendimiento: el header X-Business-Id lo agrega services/api.js.
import { api } from "@/services/api";
import { ClienteDuplicado, soloDigitos } from "@/services/clientes-comun";
import { aBodyCliente, aCliente } from "@/services/mapeos";

// Todos los clientes del emprendimiento, ordenados por nombre. La pantalla filtra mientras se escribe.
export async function obtenerClientes(emprendimientoId) {
  const clientes = await api.get("/clients", { emprendimientoId });
  return clientes.map(aCliente);
}

// Un 409 al crear o editar: el WhatsApp ya es de otro cliente. Lo buscamos por teléfono para decir de quién es
// (y, al cargar un pedido, ofrecer usarlo: ClienteDuplicado).
async function duplicado(emprendimientoId, digitos, error) {
  if (error.estado !== 409) throw error;
  const coincidencias = await api.get(`/clients?search=${digitos}`, { emprendimientoId });
  const existente = coincidencias.map(aCliente).find((c) => c.telefono === digitos) ?? null;
  throw new ClienteDuplicado(existente);
}

// Alta: la rápida al cargar un pedido (nombre y WhatsApp) o la de la pantalla de Clientes (también dirección y
// observaciones, que son opcionales).
export async function crearCliente(emprendimientoId, { nombre, telefono, direccion, notas }) {
  const digitos = soloDigitos(telefono);
  try {
    const creado = await api.post("/clients", aBodyCliente({ nombre, telefono: digitos, direccion, notas }), { emprendimientoId });
    return aCliente(creado);
  } catch (error) {
    return duplicado(emprendimientoId, digitos, error);
  }
}

// Editar desde la pantalla de Clientes (PATCH /api/clients/:id): nombre, WhatsApp, dirección y observaciones.
// Una dirección u observación vacía se manda como null, que en backend la borra.
export async function actualizarCliente(emprendimientoId, clienteId, { nombre, telefono, direccion = "", notas = "" }) {
  const digitos = soloDigitos(telefono);
  try {
    const actualizado = await api.patch(`/clients/${clienteId}`, aBodyCliente({ nombre, telefono: digitos, direccion, notas }), { emprendimientoId });
    return aCliente(actualizado);
  } catch (error) {
    return duplicado(emprendimientoId, digitos, error);
  }
}
