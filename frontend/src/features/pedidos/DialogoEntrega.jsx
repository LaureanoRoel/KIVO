import Boton from "@/components/atomos/Boton";
import Dialogo from "@/components/organismos/Dialogo";
import { formatearMoneda } from "@/lib/formato";

// Antes del último paso (Listo → Entregado), que no tiene vuelta atrás:
// - sin pagar (regla del front, 2026-11-12): hay que registrar el cobro; se ofrece hacer las dos cosas de una vez.
// - pagado (2026-11-21, "que no se equivoque"): una confirmación corta, por si se tocó el pedido equivocado.
// pedido: el que se quiso entregar (useAccionesPedido().porEntregar), o null si está cerrado.
export default function DialogoEntrega({ pedido, onEntregar, onCobrarYEntregar, onCerrar }) {
  const pagado = pedido?.estadoCobro === "pagado";
  return (
    <Dialogo titulo={pagado ? `¿Ya entregaste el pedido #${pedido.numero}?` : "Falta registrar el cobro"} abierto={Boolean(pedido)} onCerrar={onCerrar}>
      {pedido && (
        <div className="flex flex-col gap-4">
          {pagado ? (
            <p>
              El pedido de <strong>{pedido.cliente?.nombre ?? "este cliente"}</strong> ({formatearMoneda(pedido.total)}, pagado) pasa a{" "}
              <strong>Entregado</strong>. Después ya no se puede cambiar.
            </p>
          ) : (
            <p>
              El pedido <strong>#{pedido.numero}</strong> ({formatearMoneda(pedido.total)}) todavía figura con <strong>pago pendiente</strong>.
              Para entregarlo, primero marcalo como pagado.
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Boton variante="secundario" onClick={onCerrar}>
              Volver
            </Boton>
            {pagado ? <Boton onClick={onEntregar}>Sí, ya lo entregué</Boton> : <Boton onClick={onCobrarYEntregar}>Marcar como pagado y entregar</Boton>}
          </div>
        </div>
      )}
    </Dialogo>
  );
}
