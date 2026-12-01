// Clientes SIMULADOS (#56): el modo de prueba. Siempre filtra por emprendimiento (docs/decisiones.md §6).
// services/clientes.js elige entre este archivo y clientes-api.js. Se comporta como /api/clients
// (docs/contratos.md): nombre y teléfono obligatorios (#51), teléfono solo con dígitos y sin repetir.
import { clientes as clientesSemilla } from "@/mocks/clientes";
import { ClienteDuplicado, soloDigitos } from "@/services/clientes-comun";
import { simularRed } from "@/services/red";

const CLAVE = "innovalab:clientes";

// Lectura local, sin "red" (la usan otros servicios para mostrar el nombre del cliente).
// Si un cliente de la semilla se editó, la versión guardada (mismo id) reemplaza a la de la semilla.
export function leerClientes() {
  try {
    const guardados = JSON.parse(localStorage.getItem(CLAVE)) ?? [];
    const editados = new Set(guardados.map((c) => c.id));
    return [...clientesSemilla.filter((c) => !editados.has(c.id)), ...guardados];
  } catch {
    return clientesSemilla;
  }
}

export async function obtenerClientes(emprendimientoId) {
  await simularRed();
  return leerClientes()
    .filter((c) => c.emprendimientoId === emprendimientoId)
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
}

// Lo guardado en este navegador (los de la semilla no se tocan: un cliente editado de la semilla se guarda acá con
// su mismo id y tapa al original, ver leerClientes).
function leerGuardados() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE)) ?? [];
  } catch {
    return []; // datos rotos: se arranca de nuevo
  }
}

const repetido = (emprendimientoId, digitos, salvoId) =>
  leerClientes().find((c) => c.emprendimientoId === emprendimientoId && c.id !== salvoId && soloDigitos(c.telefono) === digitos);

// Alta (rápida al cargar un pedido, o completa desde Clientes). Un teléfono que ya tiene otro cliente da
// ClienteDuplicado, como el 409 de backend.
export async function crearCliente(emprendimientoId, { nombre, telefono, direccion = "", notas = "" }) {
  await simularRed();
  const digitos = soloDigitos(telefono);
  const existente = repetido(emprendimientoId, digitos);
  if (existente) throw new ClienteDuplicado(existente);

  const cliente = { id: `cli-${crypto.randomUUID()}`, emprendimientoId, nombre: nombre.trim(), telefono: digitos, direccion: direccion.trim(), notas: notas.trim() };
  localStorage.setItem(CLAVE, JSON.stringify([...leerGuardados(), cliente]));
  return cliente;
}

// Editar desde la pantalla de Clientes (como PATCH /api/clients/:id).
export async function actualizarCliente(emprendimientoId, clienteId, { nombre, telefono, direccion = "", notas = "" }) {
  await simularRed();
  const digitos = soloDigitos(telefono);
  const actual = leerClientes().find((c) => c.id === clienteId && c.emprendimientoId === emprendimientoId);
  if (!actual) throw new Error("No encontramos ese cliente.");
  const existente = repetido(emprendimientoId, digitos, clienteId);
  if (existente) throw new ClienteDuplicado(existente);

  const actualizado = { ...actual, nombre: nombre.trim(), telefono: digitos, direccion: direccion.trim(), notas: notas.trim() };
  localStorage.setItem(CLAVE, JSON.stringify([...leerGuardados().filter((c) => c.id !== clienteId), actualizado]));
  return actualizado;
}
