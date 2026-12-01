"use client";

import { useState } from "react";
import Boton from "@/components/atomos/Boton";
import Icono from "@/components/atomos/Icono";
import FormularioDireccion from "@/features/pedidos/FormularioDireccion";
import FormularioEntrega from "@/features/pedidos/FormularioEntrega";
import { InsigniaCobro, InsigniaEstado, InsigniaOrigen } from "@/features/pedidos/Insignias";
import { ACCION_SIGUIENTE, ESTADOS, FALTANTES, linkWhatsapp, modalidadDe } from "@/features/pedidos/presentacion";
import { SIGUIENTE_ESTADO } from "@/services/pedidos";
import { formatearDia, formatearFechaHora, formatearHora, formatearMoneda, pluralizar } from "@/lib/formato";

function textoDeEvento(evento) {
  if (evento.tipo === "estado") return `Pedido ${ESTADOS[evento.estado].etiqueta.toLowerCase()}`;
  if (evento.tipo === "cobro") return evento.estadoCobro === "pagado" ? "Pago acreditado" : "Pago marcado como pendiente";
  return evento.detalle;
}


const nombreItem = (item) => (item.variante ? `${item.producto} · ${item.variante}` : item.producto);
const faltaStockDe = (item) => item.controlaStock !== false && item.cantidad > (item.stockDisponible ?? 0);

// Disponibilidad de cada producto mientras el pedido espera ser preparado (#91).
function Disponibilidad({ item }) {
  if (item.controlaStock === false) return <span className="text-xs text-texto-suave">Se hace a pedido</span>;
  const stock = item.stockDisponible ?? 0;
  if (faltaStockDe(item)) {
    return (
      <span className="text-xs font-semibold text-error">
        Hay {stock}: faltan {item.cantidad - stock}
      </span>
    );
  }
  return <span className="text-xs text-exito">Hay {stock} en stock</span>;
}

// Detalle del pedido (#54, #55, #72). `onAccion(tipo)`: "avanzar" | "cancelar" | "cobro".
// modalidades: las del emprendimiento, para editar la entrega (#74).
export default function DetallePedido({ pedido, ocupado, modalidades, onAccion, onCompletarDireccion, onEditarEntrega }) {
  const [confirmandoCancelacion, setConfirmandoCancelacion] = useState(false);
  const [editandoEntrega, setEditandoEntrega] = useState(false);
  const accion = ACCION_SIGUIENTE[pedido.estado];
  const activo = Boolean(accion);
  const modalidad = modalidadDe(pedido);
  // Antes de prepararlo se revisa si alcanza el stock de cada producto (#91).
  const revisarStock = pedido.estado === "recibido";
  const sinStock = revisarStock ? pedido.items.filter(faltaStockDe) : [];

  async function guardarEntrega(datos) {
    await onEditarEntrega(pedido, datos);
    setEditandoEntrega(false);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xl font-bold">Pedido #{pedido.numero}</p>
          <InsigniaEstado estado={pedido.estado} />
        </div>
        <p className="text-sm text-texto-suave">{formatearFechaHora(pedido.createdAt)}</p>
        <InsigniaOrigen origen={pedido.origen} />
      </div>

      {/* Lo que falta para poder prepararlo (#72) */}
      {pedido.faltantes.includes("direccion") && activo && !editandoEntrega && (
        <div className="flex flex-col gap-3">
          <p className="flex items-start gap-3 rounded-control bg-primario p-4 text-sm text-white">
            <Icono nombre="alerta" className="size-5" />
            <span>
              <span className="block font-semibold">{FALTANTES.direccion}</span>
              Completala para preparar el pedido.
            </span>
          </p>
          <FormularioDireccion onGuardar={(direccion) => onCompletarDireccion(pedido, direccion)} />
        </div>
      )}

      <section className="flex flex-col gap-1 border-t border-borde pt-4">
        <h3 className="font-semibold">Cliente</h3>
        <p>{pedido.cliente?.nombre ?? "Cliente sin nombre"}</p>
        {pedido.cliente?.telefono && (
          <a
            href={linkWhatsapp(pedido.cliente.telefono)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-tactil w-fit items-center gap-2 text-sm text-texto-suave underline underline-offset-4 hover:text-texto"
          >
            <Icono nombre="telefono" className="size-4" />
            {pedido.cliente.telefono} · Escribirle por WhatsApp
          </a>
        )}
      </section>

      {/* Cobro: visualmente distintivo (#55) */}
      <section className="flex flex-col gap-3 rounded-control border border-borde bg-fondo p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-sm text-texto-suave">
            <Icono nombre="pago" className="size-4" />
            Estado de cobro
          </span>
          <InsigniaCobro estadoCobro={pedido.estadoCobro} />
        </div>
        <p className="text-2xl font-bold">{formatearMoneda(pedido.total)}</p>
        {pedido.estado !== "cancelado" && (
          <Boton variante="secundario" disabled={ocupado} onClick={() => onAccion("cobro")}>
            {ocupado ? "Guardando…" : pedido.estadoCobro === "pagado" ? "Marcar como pendiente" : "Marcar como pagado"}
          </Boton>
        )}
      </section>

      {/* Entrega (#55, #118). Mientras el pedido está activo se puede corregir (#74). */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-semibold">Entrega</h3>
          {activo && !editandoEntrega && (
            <Boton variante="texto" aria-label="Editar la entrega" onClick={() => setEditandoEntrega(true)}>
              Editar
            </Boton>
          )}
        </div>
        {editandoEntrega ? (
          <FormularioEntrega pedido={pedido} modalidades={modalidades} onGuardar={guardarEntrega} onCancelar={() => setEditandoEntrega(false)} />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1 rounded-control border border-borde p-3">
                <span className="text-xs text-texto-suave">Modalidad</span>
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <Icono nombre={modalidad.icono} className="size-4" />
                  {modalidad.etiqueta}
                </span>
              </div>
              <div className="flex flex-col gap-1 rounded-control border border-borde p-3">
                <span className="text-xs text-texto-suave">Horario previsto</span>
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <Icono nombre="reloj" className="size-4" />
                  {pedido.fechaPrevista ? `${formatearDia(pedido.fechaPrevista)}, ${formatearHora(pedido.fechaPrevista)}` : "Sin fecha"}
                </span>
              </div>
            </div>
            {pedido.direccion && <p className="text-sm text-texto-suave">{pedido.direccion}</p>}
            {pedido.observaciones && (
              <p className="rounded-control bg-fondo p-3 text-sm">
                <span className="block text-xs font-semibold text-texto-suave">Nota del cliente</span>
                {pedido.observaciones}
              </p>
            )}
          </>
        )}
      </section>

      <section className="flex flex-col gap-3 rounded-control bg-fondo p-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Productos del pedido</h3>
          <span className="text-sm text-texto-suave">{pluralizar(pedido.unidades, "unidad", "unidades")}</span>
        </div>
        <ul className="flex flex-col gap-3">
          {pedido.items.map((item) => (
            <li key={item.varianteId} className="flex items-start gap-3 text-sm">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-control border border-borde bg-superficie font-semibold">
                {item.cantidad}
              </span>
              <span className="flex flex-1 flex-col">
                <span className="font-medium">{item.producto}</span>
                {item.variante && <span className="text-xs text-texto-suave">{item.variante}</span>}
                <span className="text-xs text-texto-suave">{formatearMoneda(item.precioUnitario)} c/u</span>
                {revisarStock && <Disponibilidad item={item} />}
              </span>
              <span className="font-medium">{formatearMoneda(item.subtotal)}</span>
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-between border-t border-borde pt-3">
          <span className="font-semibold">Total del pedido</span>
          <span className="text-xl font-bold">{formatearMoneda(pedido.total)}</span>
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="font-semibold">Actividad reciente</h3>
        <ul className="flex flex-col gap-1 text-sm text-texto-suave">
          {pedido.historial.map((evento, indice) => (
            <li key={indice}>
              {formatearDia(evento.fecha)}, {formatearHora(evento.fecha)} · {textoDeEvento(evento)}
            </li>
          ))}
        </ul>
      </section>

      {activo && (
        <div className="flex flex-col gap-3 border-t border-borde pt-4">
          {/* Banner en línea del UI Kit (#89): rojo suave con borde, justo arriba de "Confirmar pedido" */}
          {sinStock.length > 0 && (
            <p role="status" className="flex items-start gap-2 rounded-control border border-error/30 bg-error-suave p-4 text-sm text-error-texto">
              <Icono nombre="alerta" className="size-5" />
              <span>
                Atención: stock insuficiente para {sinStock.map(nombreItem).join(", ")}. Reponelo antes de confirmar el pedido.
              </span>
            </p>
          )}
          <p className="text-sm text-texto-suave">Próximo estado: {ESTADOS[SIGUIENTE_ESTADO[pedido.estado]].etiqueta}</p>
          <Boton anchoCompleto disabled={ocupado || pedido.faltantes.length > 0} onClick={() => onAccion("avanzar")}>
            {ocupado ? "Guardando…" : accion}
            {!ocupado && <Icono nombre="flechaDerecha" className="size-4" />}
          </Boton>

          {confirmandoCancelacion ? (
            <div className="flex flex-col gap-2 rounded-control bg-error-suave p-3">
              <p className="text-sm text-error-texto">
                ¿Cancelamos el pedido #{pedido.numero}?
                {pedido.estado !== "recibido" && " Las unidades vuelven al stock."}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Boton variante="secundario" onClick={() => setConfirmandoCancelacion(false)}>
                  No, volver
                </Boton>
                <Boton variante="peligro" disabled={ocupado} onClick={() => onAccion("cancelar")}>
                  Sí, cancelar
                </Boton>
              </div>
            </div>
          ) : (
            <Boton variante="texto" onClick={() => setConfirmandoCancelacion(true)}>
              Cancelar pedido
            </Boton>
          )}
        </div>
      )}
    </div>
  );
}
