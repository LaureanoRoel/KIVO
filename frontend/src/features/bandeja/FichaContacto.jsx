"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import Boton from "@/components/atomos/Boton";
import CampoTexto from "@/components/atomos/CampoTexto";
import Insignia from "@/components/atomos/Insignia";
import { esquemaNotas, MAXIMO_NOTAS } from "@/features/bandeja/esquemas";
import { ETAPAS_CONTACTO, formatearTelefono, nombreDe, ORDEN_ETAPAS } from "@/features/bandeja/presentacion";
import { COBRO, ESTADOS } from "@/features/pedidos/presentacion";
import { formatearDia, formatearMoneda } from "@/lib/formato";
import { actualizarConversacion, obtenerPedidosDeConversacion } from "@/services/bandeja";

// Recorrido del contacto (embudo de ventas): Nuevo → En conversación → Interesado → Cliente (y Perdido aparte).
// La etapa actual va en rosa, las anteriores en oscuro con un tilde. Se toca una etapa para cambiarla a mano.
function EtapasContacto({ actual, deshabilitado, onCambiar }) {
  const indiceActual = ORDEN_ETAPAS.indexOf(actual);
  return (
    <ol className="flex flex-col" aria-label="Etapa del contacto">
      {ORDEN_ETAPAS.map((clave, indice) => {
        const esActual = clave === actual;
        const pasada = indiceActual >= 0 && indice < indiceActual && actual !== "perdido";
        const ultima = indice === ORDEN_ETAPAS.length - 1;
        return (
          <li key={clave} className="relative flex">
            {!ultima && (
              <span aria-hidden="true" className={`absolute left-[0.6875rem] top-6 h-[calc(100%-1.25rem)] w-0.5 ${pasada ? "bg-[#211f27]" : "bg-borde"}`} />
            )}
            <button
              type="button"
              disabled={deshabilitado || esActual}
              aria-current={esActual ? "step" : undefined}
              onClick={() => onCambiar(clave)}
              className="flex min-h-9 w-full items-center gap-3 rounded-control py-1 text-left text-sm hover:bg-fondo focus-visible:outline-2 focus-visible:outline-primario disabled:cursor-default"
            >
              <span
                aria-hidden="true"
                className={`relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border-2 ${esActual ? "border-[#fc8cbc] bg-[#fc8cbc]" : pasada ? "border-[#211f27] bg-[#211f27] text-white" : "border-borde bg-white"}`}
              >
                {pasada && (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="size-3">
                    <path d="m5 12 5 5 9-10" />
                  </svg>
                )}
              </span>
              <span className={esActual ? "font-semibold" : pasada ? "" : "text-texto-suave"}>{ETAPAS_CONTACTO[clave].etiqueta}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

// Ficha del contacto de la charla: la etapa (embudo de ventas), notas propias y los pedidos de ese cliente (los que
// armó la IA por WhatsApp y los demás). Cada pedido abre su detalle en Pedidos.
export default function FichaContacto({ conversacion, emprendimientoId, onCambio, className = "" }) {
  const { contacto } = conversacion;
  const [pedidos, setPedidos] = useState({ cargando: true, error: null, lista: [] });
  const [etapa, setEtapa] = useState({ guardando: false, error: null });
  const [notasGuardadas, setNotasGuardadas] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useForm({ resolver: zodResolver(esquemaNotas), defaultValues: { notas: conversacion.notas } });

  useEffect(() => {
    let vigente = true;
    obtenerPedidosDeConversacion(emprendimientoId, conversacion.id)
      .then((lista) => vigente && setPedidos({ cargando: false, error: null, lista }))
      .catch((error) => vigente && setPedidos({ cargando: false, error: error.message, lista: [] }));
    return () => {
      vigente = false;
    };
  }, [emprendimientoId, conversacion.id]);

  async function cambiarEtapa(nueva) {
    const anterior = contacto.etapa;
    onCambio({ contacto: { etapa: nueva } });
    setEtapa({ guardando: true, error: null });
    try {
      await actualizarConversacion(emprendimientoId, conversacion.id, { etapa: nueva });
      setEtapa({ guardando: false, error: null });
    } catch (error) {
      onCambio({ contacto: { etapa: anterior } });
      setEtapa({ guardando: false, error: error.message });
    }
  }

  async function guardarNotas({ notas }) {
    setNotasGuardadas(false);
    try {
      const respuesta = await actualizarConversacion(emprendimientoId, conversacion.id, { notas });
      onCambio({ notas: respuesta.notas ?? notas });
      reset({ notas: respuesta.notas ?? notas });
      setNotasGuardadas(true);
    } catch (error) {
      setError("root", { message: error.message || "No pudimos guardar las notas. Probá de nuevo." });
    }
  }

  return (
    <aside aria-labelledby="t-ficha" className={`flex flex-col gap-5 rounded-tarjeta border border-borde bg-superficie p-4 ${className}`}>
      <div>
        <h2 id="t-ficha" className="font-semibold">
          Ficha del contacto
        </h2>
        <p className="mt-1 text-sm">{nombreDe(contacto)}</p>
        {contacto.nombre && <p className="text-sm text-texto-suave">{formatearTelefono(contacto.telefono)}</p>}
        {contacto.clienteId && <p className="mt-1 text-xs text-texto-suave">Ya está en Clientes.</p>}
      </div>

      <section aria-labelledby="t-etapa-contacto" className="flex flex-col gap-2">
        <h3 id="t-etapa-contacto" className="text-sm font-medium">
          Etapa
        </h3>
        <EtapasContacto actual={contacto.etapa} deshabilitado={etapa.guardando} onCambiar={cambiarEtapa} />
        {etapa.error && (
          <p role="alert" className="text-sm text-error-texto">
            {etapa.error}
          </p>
        )}
      </section>

      <form onSubmit={handleSubmit(guardarNotas)} noValidate className="flex flex-col gap-1.5">
        <label htmlFor="notas-contacto" className="text-sm font-medium">
          Notas <span className="font-normal text-texto-suave">(solo las ves vos)</span>
        </label>
        <CampoTexto
          id="notas-contacto"
          multilinea
          rows={3}
          maxLength={MAXIMO_NOTAS}
          placeholder="Ej.: prefiere retirar a la tarde"
          conError={Boolean(errors.notas || errors.root)}
          {...register("notas", { onChange: () => setNotasGuardadas(false) })}
        />
        {(errors.notas || errors.root) && (
          <p role="alert" className="text-sm text-error-texto">
            {errors.notas?.message ?? errors.root.message}
          </p>
        )}
        <div className="flex items-center gap-3">
          <Boton type="submit" variante="secundario" disabled={!isDirty || isSubmitting}>
            Guardar notas
          </Boton>
          {notasGuardadas && (
            <p role="status" className="text-sm text-exito-texto">
              Guardadas.
            </p>
          )}
        </div>
      </form>

      <section aria-labelledby="t-pedidos-contacto" className="flex flex-col gap-2">
        <h3 id="t-pedidos-contacto" className="text-sm font-medium">
          Pedidos
        </h3>
        {pedidos.cargando ? (
          <p className="text-sm text-texto-suave">Buscando sus pedidos…</p>
        ) : pedidos.error ? (
          <p role="alert" className="text-sm text-error-texto">
            {pedidos.error}
          </p>
        ) : pedidos.lista.length === 0 ? (
          <p className="text-sm text-texto-suave">Todavía no tiene pedidos.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-borde overflow-hidden rounded-xl border border-borde">
            {pedidos.lista.map((pedido) => (
              <li key={pedido.id}>
                <Link
                  href={`/pedidos?pedido=${pedido.id}`}
                  className="flex flex-col gap-1 px-3 py-2.5 hover:bg-fondo focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primario"
                >
                  <span className="flex items-baseline justify-between gap-2 text-sm">
                    <span>
                      {formatearDia(pedido.createdAt)}
                      {pedido.origen === "whatsapp" && <span className="text-texto-suave"> · por WhatsApp</span>}
                    </span>
                    <span className="font-semibold tabular-nums">{formatearMoneda(pedido.total)}</span>
                  </span>
                  <span className="flex flex-wrap gap-1">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ESTADOS[pedido.estado].clases}`}>{ESTADOS[pedido.estado].etiqueta}</span>
                    <Insignia tono={COBRO[pedido.estadoCobro].tono}>{COBRO[pedido.estadoCobro].etiqueta}</Insignia>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </aside>
  );
}
