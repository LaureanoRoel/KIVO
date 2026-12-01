import { useEffect, useState } from "react";
import { contarPedidosEnCurso } from "@/services/pedidos";

// Pastilla "2 pedidos" del selector: cuántos pedidos en curso tiene cada emprendimiento que no es el activo
// (el activo muestra "Activo"). Se pide recién al abrir el selector, un GET por emprendimiento (como mucho 2).
// Si falla, la pastilla no aparece: es un dato de ayuda, no hace falta avisar.
export function usePedidosEnCurso(emprendimientos, activoId, abierto) {
  const [conteos, setConteos] = useState({});
  // Texto en vez de array: así el efecto no se repite en cada render (el array sería nuevo cada vez).
  const ids = emprendimientos
    .filter((e) => e.id !== activoId)
    .map((e) => e.id)
    .join(",");

  useEffect(() => {
    if (!abierto || !ids) return;
    let vigente = true;
    for (const id of ids.split(",")) {
      contarPedidosEnCurso(id)
        .then((cantidad) => vigente && setConteos((anteriores) => ({ ...anteriores, [id]: cantidad })))
        .catch(() => {});
    }
    return () => {
      vigente = false;
    };
  }, [abierto, ids]);

  return conteos;
}
