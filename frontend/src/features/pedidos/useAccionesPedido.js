import { useRef, useState } from "react";
import { useAvisos } from "@/components/organismos/Avisos";
import { ESTADOS } from "@/features/pedidos/presentacion";
import { listar } from "@/lib/formato";
import { avanzarPedido, cambiarCobro, confirmarPedido } from "@/services/pedidos";

// "Ojo: quedan pocas unidades de Remera · L (2 u.) y Gorro (1 u.)." (lowStockAlert al confirmar, contrato fila 17).
// Como mucho 2 nombres; el resto, "y N más". Sin alertas, nada.
function avisoStockBajo(alertas = []) {
  if (!alertas.length) return "";
  const nombres = alertas.slice(0, 2).map((a) => `${a.nombre} (${a.stock} u.)`);
  const resto = alertas.length - nombres.length;
  return ` Ojo: quedan pocas unidades de ${listar(resto ? [...nombres, `${resto} más`] : nombres)}.`;
}

// Acciones sobre un pedido que comparten el tablero (#58) y el Inicio (#132): ejecutan la tarea del servicio,
// muestran el resultado en un aviso y, si al confirmar falta stock, guardan los datos para el modal de #6
// (DialogoStockInsuficiente).
// - onActualizado(pedido): la pantalla reemplaza ese pedido en su lista.
// - onMovioStock(): confirmar o cancelar cambia el stock; la pantalla vuelve a pedir lo que necesite.
export function useAccionesPedido({ emprendimientoId, onActualizado, onMovioStock }) {
  const { mostrarAviso } = useAvisos();
  const [ocupadoId, setOcupadoId] = useState(null); // pedido con una acción en curso (su botón se deshabilita)
  const [faltaStock, setFaltaStock] = useState(null);
  const [porEntregar, setPorEntregar] = useState(null); // pedido listo esperando la confirmación de entrega
  const enCurso = useRef(new Set()); // ids de pedidos con una acción mandándose

  async function ejecutar(pedido, tarea, mensajeExito, { mueveStock = false } = {}) {
    // Un segundo toque mientras se guarda no repite la acción (#183): el botón se deshabilita con ocupadoId, pero
    // eso llega en el próximo render; la ref corta ya mismo (dos cobros o dos entregas del mismo pedido).
    if (enCurso.current.has(pedido.id)) return;
    enCurso.current.add(pedido.id);
    setOcupadoId(pedido.id);
    try {
      const actualizado = await tarea();
      onActualizado(actualizado);
      mostrarAviso({ mensaje: mensajeExito(actualizado), tono: "exito" });
      if (mueveStock) onMovioStock?.();
    } catch (error) {
      if (error.name === "StockInsuficiente") {
        const item = pedido.items.find((i) => i.varianteId === error.detalle.varianteId);
        setFaltaStock({ ...error.detalle, numero: pedido.numero, productoId: item?.productoId });
      } else {
        mostrarAviso({ mensaje: error.message, tono: "error" });
      }
    } finally {
      enCurso.current.delete(pedido.id);
      setOcupadoId(null);
    }
  }

  // Botón de la tarjeta: Confirmar (descuenta stock) → Marcar listo → Entregar.
  // Entregar es el último paso y no tiene vuelta atrás: siempre pasa por DialogoEntrega, que pide registrar el
  // cobro si falta (regla del front, 2026-11-12) o confirmar la entrega si ya está pagado (2026-11-21).
  const avanzar = (pedido) => {
    if (pedido.estado === "listo") {
      setPorEntregar(pedido);
      return Promise.resolve();
    }
    return ejecutar(
      pedido,
      () => (pedido.estado === "recibido" ? confirmarPedido(emprendimientoId, pedido.id) : avanzarPedido(emprendimientoId, pedido.id)),
      // Toast del UI Kit (#89) al confirmar (+ lo que quedó con stock bajo); en los demás pasos, a qué estado pasó.
      (p) =>
        pedido.estado === "recibido"
          ? `Pedido #${p.numero} confirmado. Stock descontado.${avisoStockBajo(p.alertasStock)}`
          : `El pedido #${p.numero} pasó a ${ESTADOS[p.estado].etiqueta}.`,
      { mueveStock: pedido.estado === "recibido" },
    );
  };

  // "Sí, ya lo entregué" (pedido pagado).
  function entregar() {
    const pedido = porEntregar;
    setPorEntregar(null);
    return ejecutar(pedido, () => avanzarPedido(emprendimientoId, pedido.id), (p) => `Pedido #${p.numero} entregado.`);
  }

  // "Marcar como pagado y entregar": primero el cobro (y se muestra enseguida, por si el segundo paso falla) y
  // después el último paso.
  function cobrarYEntregar() {
    const pedido = porEntregar;
    setPorEntregar(null);
    return ejecutar(
      pedido,
      async () => {
        onActualizado(await cambiarCobro(emprendimientoId, pedido.id, "pagado"));
        return avanzarPedido(emprendimientoId, pedido.id);
      },
      (p) => `Pedido #${p.numero} cobrado y entregado.`,
    );
  }

  return {
    ocupadoId,
    faltaStock,
    cerrarFaltaStock: () => setFaltaStock(null),
    porEntregar,
    cerrarEntrega: () => setPorEntregar(null),
    entregar,
    cobrarYEntregar,
    ejecutar,
    avanzar,
  };
}
