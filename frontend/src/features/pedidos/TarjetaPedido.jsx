import Boton from "@/components/atomos/Boton";
import Icono from "@/components/atomos/Icono";
import Insignia from "@/components/atomos/Insignia";
import { InsigniaCobro, InsigniaOrigen } from "@/features/pedidos/Insignias";
import { ACCION_SIGUIENTE, ESTADOS, modalidadDe, urgenciaDe } from "@/features/pedidos/presentacion";
import { formatearDia, formatearHora, formatearMoneda, pluralizar } from "@/lib/formato";

// Qué lleva el pedido, en dos renglones: "Remera básica × 2" y "S + M · $ 12.000 c/u". Con productos de precios
// distintos y sin variantes, el segundo renglón dice cuántos productos son.
function resumenDeItems(items, unidades) {
  const porProducto = new Map();
  for (const item of items) porProducto.set(item.producto, (porProducto.get(item.producto) ?? 0) + item.cantidad);
  const titulo = [...porProducto].map(([producto, cantidad]) => (cantidad > 1 ? `${producto} × ${cantidad}` : producto)).join(" + ");
  const variantes = items.map((item) => item.variante).filter(Boolean);
  const mismoPrecio = items.length > 0 && new Set(items.map((item) => item.precioUnitario)).size === 1;
  const detalle = [variantes.join(" + "), mismoPrecio && unidades > 1 && `${formatearMoneda(items[0].precioUnitario)} c/u`].filter(Boolean).join(" · ");
  return { titulo, detalle: detalle || pluralizar(unidades, "producto") };
}

// El renglón chico de abajo: qué está pasando con el pedido en su etapa.
function notaDe(pedido) {
  if (pedido.estado === "recibido") return `Entró ${formatearDia(pedido.createdAt).toLowerCase()} · ${formatearHora(pedido.createdAt)}`;
  if (pedido.estado === "en_preparacion") return "Armando paquete";
  if (pedido.estado === "listo") {
    if (pedido.estadoCobro === "pagado") return "Listo para entregar";
    return pedido.modalidadEntrega === "retiro" ? "Cobrar al retirar" : "Cobrar al entregar";
  }
  return pedido.estado === "entregado" ? "Pedido terminado" : "No se entregó";
}

// Tarjeta del tablero de Pedidos (nuevo diseño): canal y número; cliente y lo que lleva; la entrega (con el aviso
// de atraso, rojo o amarillo, como siempre); el total con el estado del cobro; y abajo, "Ver pedido →" y el botón
// para pasar a la etapa siguiente. Los terminados muestran su etapa en lugar del botón.
// Para confirmar se dice "Confirmar pedido" y no "Avanzar" (el diseño): confirmar descuenta el stock.
export default function TarjetaPedido({ pedido, seleccionado, ocupado, onVerDetalle, onAvanzar }) {
  const accion = ACCION_SIGUIENTE[pedido.estado];
  const bloqueado = pedido.faltantes.length > 0;
  const urgencia = urgenciaDe(pedido);
  const nombre = pedido.cliente?.nombre ?? "Cliente sin nombre";
  const { titulo, detalle } = resumenDeItems(pedido.items, pedido.unidades);
  const cuando = pedido.fechaPrevista ? `${formatearDia(pedido.fechaPrevista)}, ${formatearHora(pedido.fechaPrevista)}` : "Sin fecha";
  const lugar = pedido.modalidadEntrega === "envio" ? pedido.direccion : null;

  return (
    <article className={`flex flex-col gap-3 rounded-xl border bg-superficie p-4 ${seleccionado ? "border-primario ring-1 ring-primario" : "border-borde"}`}>
      <div className="flex items-center justify-between gap-2">
        <InsigniaOrigen origen={pedido.origen} />
        <span className="text-xs text-texto-suave">#{pedido.numero}</span>
      </div>

      <div className="flex min-w-0 flex-col gap-0.5">
        <h3 className="truncate text-xl font-semibold">{nombre}</h3>
        <p className="truncate text-sm font-semibold">{titulo}</p>
        <p className="truncate text-xs text-texto-suave">{detalle}</p>
      </div>

      <div className="flex flex-col gap-1 border-t border-borde pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold">{modalidadDe(pedido).etiqueta}</p>
          {urgencia && (
            <Insignia tono={urgencia.tono} icono="reloj">
              {urgencia.texto}
            </Insignia>
          )}
        </div>
        <p className="truncate text-xs text-texto-suave">{[cuando, lugar].filter(Boolean).join(" · ")}</p>
        {bloqueado && (
          <span className="mt-1 self-start">
            <Insignia tono="error" icono="alerta">
              Información faltante
            </Insignia>
          </span>
        )}
      </div>

      <div className="flex items-center justify-between gap-2">
        <p className="text-2xl font-semibold tabular-nums">{formatearMoneda(pedido.total)}</p>
        <InsigniaCobro estadoCobro={pedido.estadoCobro} />
      </div>

      <div className="-my-1 flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-xs text-texto-suave">{notaDe(pedido)}</span>
        <button
          type="button"
          onClick={() => onVerDetalle(pedido)}
          aria-pressed={seleccionado}
          aria-label={`Ver pedido #${pedido.numero} de ${nombre}`}
          className="-mr-2 inline-flex min-h-10 shrink-0 items-center gap-1 rounded-control px-2 text-xs font-semibold hover:bg-fondo focus-visible:outline-2 focus-visible:outline-primario"
        >
          Ver pedido
          <Icono nombre="flechaDerecha" className="size-3.5" />
        </button>
      </div>

      {accion ? (
        <Boton tamano="chico" anchoCompleto disabled={ocupado || bloqueado} aria-label={`${accion}: pedido #${pedido.numero}`} onClick={() => onAvanzar(pedido)}>
          {/* Mientras se guarda, se nota (#184): el botón queda deshabilitado y lo dice */}
          {ocupado ? (
            "Guardando…"
          ) : (
            <>
              {accion}
              {pedido.estado !== "listo" && <Icono nombre="flechaDerecha" className="size-4" />}
            </>
          )}
        </Boton>
      ) : (
        <p className={`flex h-10 items-center justify-center gap-1.5 rounded-control text-xs font-semibold tracking-wide uppercase ${ESTADOS[pedido.estado].clases}`}>
          {pedido.estado === "entregado" && <Icono nombre="check" className="size-4" />}
          {ESTADOS[pedido.estado].etiqueta}
        </p>
      )}
    </article>
  );
}
