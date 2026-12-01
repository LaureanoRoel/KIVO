import { useState } from "react";
import Link from "next/link";
import Icono from "@/components/atomos/Icono";
import Interruptor from "@/components/atomos/Interruptor";
import AvatarContacto from "@/features/bandeja/AvatarContacto";
import { InsigniaCobro, InsigniaEstado } from "@/features/pedidos/Insignias";
import { formatearDia, formatearMoneda } from "@/lib/formato";
import { CANALES, claveEtapa, ETAPAS, nombreContacto, ORDEN_ETAPAS } from "@/features/bandeja/presentacion";

const titulo = "text-xs font-semibold uppercase tracking-wide text-texto-suave";

// Recorrido del contacto: Nuevo → En conversación → Interesado → Cliente (y Perdido aparte).
// La etapa actual va en rosa, las anteriores en oscuro. Se puede tocar para cambiarla a mano.
function EtapasContacto({ actual, deshabilitado, onCambiar }) {
  const claveActual = claveEtapa(actual);
  const indiceActual = ORDEN_ETAPAS.indexOf(claveActual);
  return (
    <ol className="flex flex-col" aria-label="Etapa del contacto">
      {ORDEN_ETAPAS.map((clave, indice) => {
        const esActual = clave === claveActual;
        const pasada = indiceActual >= 0 && indice < indiceActual && claveActual !== "perdido";
        const ultima = indice === ORDEN_ETAPAS.length - 1;
        return (
          <li key={clave} className="relative flex">
            {!ultima && <span aria-hidden="true" className={`absolute left-[0.6875rem] top-6 h-[calc(100%-1.25rem)] w-0.5 ${pasada ? "bg-[#211f27]" : "bg-borde"}`} />}
            <button
              type="button"
              disabled={deshabilitado || esActual}
              aria-current={esActual ? "step" : undefined}
              onClick={() => onCambiar(clave.toUpperCase())}
              className="flex min-h-9 w-full items-center gap-3 rounded-control py-1 text-left text-sm hover:bg-[#faf9fb] focus-visible:outline-2 focus-visible:outline-primario disabled:cursor-default"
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
              <span className={esActual ? "font-semibold" : pasada ? "" : "text-texto-suave"}>{ETAPAS[clave].etiqueta}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

// Columna derecha (ficha): contacto, IA de la conversación, etapa, pedido y notas.
// Las notas arrancan con lo guardado; al cambiar de conversación el padre remonta el panel (key).
export default function PanelContacto({ conversacion, pedidos, cargandoPedidos, guardandoIa, guardandoEtapa, onCambiarIa, onCambiarEtapa, onGuardarNotas }) {
  const [notas, setNotas] = useState(conversacion.notas);
  const [guardando, setGuardando] = useState(false);
  const cambiaron = notas !== conversacion.notas;

  async function guardar() {
    setGuardando(true);
    try {
      await onGuardarNotas(notas);
    } finally {
      setGuardando(false);
    }
  }

  const { contacto } = conversacion;
  const canal = CANALES[conversacion.canal] ?? CANALES.whatsapp;
  return (
    <div className="flex flex-col">
      <section className="flex items-center gap-3 border-b border-borde p-4">
        <AvatarContacto contacto={contacto} canal={conversacion.canal} tamano="size-12" />
        <div className="min-w-0">
          <h3 className="truncate font-semibold">{nombreContacto(contacto)}</h3>
          <p className="truncate text-sm text-texto-suave">{contacto.telefono ? `+${contacto.telefono}` : `Por ${canal.etiqueta}`}</p>
        </div>
      </section>

      <section className="flex flex-col gap-3 border-b border-borde p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold">IA en esta conversación</h3>
            <p className={`text-sm ${conversacion.iaActiva ? "font-semibold text-[#05603d]" : "text-texto-suave"}`}>{conversacion.iaActiva ? "Activa" : "Pausada · respondés vos"}</p>
          </div>
          <Interruptor activo={conversacion.iaActiva} disabled={guardandoIa} onCambiar={onCambiarIa} etiqueta="Activar la IA en esta conversación" />
        </div>
        {conversacion.iaActiva ? (
          <p className="text-sm text-texto-suave">La IA entiende el mensaje, arma el pedido en Recibidos y le contesta al cliente. Si no entiende, le pregunta.</p>
        ) : (
          <p className="flex gap-2 rounded-control border border-[#f5d58a] bg-[#fff7e0] p-3 text-sm text-[#6b4e00]">
            <Icono nombre="alerta" className="mt-0.5 size-4 shrink-0" />
            Mientras esté pausada, los mensajes se guardan pero no se responde ni se crean pedidos solos.
          </p>
        )}
      </section>

      <section className="flex flex-col gap-2 border-b border-borde p-4">
        <h3 className={titulo}>Etapa</h3>
        <EtapasContacto actual={contacto.etapa} deshabilitado={guardandoEtapa} onCambiar={onCambiarEtapa} />
      </section>

      <section className="flex flex-col gap-2 border-b border-borde p-4">
        <h3 className={titulo}>Pedido</h3>
        {cargandoPedidos ? (
          <p className="text-sm text-texto-suave">Buscando pedidos…</p>
        ) : pedidos.length === 0 ? (
          <p className="text-sm text-texto-suave">Todavía no tiene pedidos.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {pedidos.map((pedido) => (
              <li key={pedido.id}>
                <Link
                  href={`/pedidos?pedido=${pedido.id}`}
                  className="flex flex-col gap-2 rounded-control border border-borde bg-white p-3 hover:bg-[#faf9fb] focus-visible:outline-2 focus-visible:outline-primario"
                >
                  <span className="flex items-center justify-between gap-2">
                    <InsigniaEstado estado={pedido.estado} />
                    <span className="font-semibold">{formatearMoneda(pedido.total)}</span>
                  </span>
                  <span className="flex items-center justify-between gap-2 text-xs text-texto-suave">
                    <span>{formatearDia(pedido.fecha)}</span>
                    <InsigniaCobro estadoCobro={pedido.estadoCobro} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-2 p-4">
        <label htmlFor="notas-conversacion" className={titulo}>
          Notas
        </label>
        <textarea
          id="notas-conversacion"
          rows={3}
          maxLength={2000}
          placeholder="Ej.: prefiere retirar por el local"
          value={notas}
          onChange={(evento) => setNotas(evento.target.value)}
          className="w-full resize-none rounded-control border border-borde bg-white p-3 text-sm placeholder:text-texto-suave focus-visible:outline-2 focus-visible:outline-primario"
        />
        <button
          type="button"
          disabled={!cambiaron || guardando}
          onClick={guardar}
          className="min-h-tactil rounded-control border border-borde bg-white px-4 text-sm font-semibold hover:bg-[#faf9fb] focus-visible:outline-2 focus-visible:outline-primario disabled:cursor-not-allowed disabled:opacity-50"
        >
          {guardando ? "Guardando…" : "Guardar notas"}
        </button>
        <AvisoDatosIa />
      </section>
    </div>
  );
}

// Aviso de privacidad (corto): qué se le manda a la IA.
export function AvisoDatosIa() {
  return (
    <p className="text-xs text-texto-suave">
      Lo que escribe el cliente se envía a <strong>Gemini (Google)</strong> para entender el pedido. La IA ve tu catálogo, no tus ventas ni otros clientes.
    </p>
  );
}
