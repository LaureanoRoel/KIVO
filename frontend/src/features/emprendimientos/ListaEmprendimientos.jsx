import Avatar from "@/components/atomos/Avatar";
import { resumenModalidades } from "@/features/emprendimientos/textos";
import { pluralizar } from "@/lib/formato";

// Lista del selector de emprendimientos (nuevo diseño, "Mi cuenta · Cambiar emprendimiento"). Cada fila tiene el
// nombre y, abajo, cuántos pedidos tiene en curso (donde el diseño pone el rubro, que la base no guarda; mientras
// no se sabe, la forma de entrega). A la derecha, "Actual" en el que se está usando, con la fila en rosa; en los
// demás, la acción ("Cambiar"). pedidosEnCurso: { [id]: cantidad }, cuando ya se sabe.
// La usan el desplegable del perfil, la hoja del celular y la pantalla de elegir al ingresar.
// enTarjetas: la pantalla de elegir. Ahí cada opción lleva borde y logo, porque todavía no hay ninguna activa y
// las filas sin borde no parecen tocables; la acción es "Entrar".
export default function ListaEmprendimientos({ emprendimientos, activoId, eligiendoId, onElegir, pedidosEnCurso = {}, enTarjetas = false, accion = "Cambiar" }) {
  const inactivo = enTarjetas ? "border border-borde bg-superficie hover:bg-fondo" : "hover:bg-fondo";
  return (
    <ul className="flex flex-col gap-2">
      {emprendimientos.map((emprendimiento) => {
        const activo = emprendimiento.id === activoId;
        const pedidos = pedidosEnCurso[emprendimiento.id];
        const detalle =
          pedidos === undefined ? resumenModalidades(emprendimiento.modalidadesEntrega) : pedidos ? `${pluralizar(pedidos, "pedido")} en curso` : "Sin pedidos en curso";
        return (
          <li key={emprendimiento.id}>
            <button
              type="button"
              onClick={() => onElegir(emprendimiento.id)}
              disabled={eligiendoId !== null}
              aria-current={activo ? "true" : undefined}
              className={`flex min-h-13 w-full items-center gap-3 rounded-lg px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-primario disabled:opacity-60 ${activo ? "bg-acento-suave" : inactivo}`}
            >
              {enTarjetas && <Avatar nombre={emprendimiento.nombre} imagen={emprendimiento.logoUrl} tamano="mini" />}
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-semibold">{emprendimiento.nombre}</span>
                <span className="truncate text-xs text-texto-suave">{detalle}</span>
              </span>
              {eligiendoId === emprendimiento.id ? (
                <span className="size-5 shrink-0 animate-spin rounded-full border-2 border-borde border-t-primario" aria-hidden="true" />
              ) : activo ? (
                <span className="shrink-0 rounded-md bg-rosa-chip px-2 py-1 text-xs font-semibold text-rosa-chip-texto">Actual</span>
              ) : (
                <span className="shrink-0 text-xs font-semibold text-texto-suave">{accion}</span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
