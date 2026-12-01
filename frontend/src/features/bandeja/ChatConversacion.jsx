import { useEffect, useRef, useState } from "react";
import Icono from "@/components/atomos/Icono";
import AvatarContacto from "@/features/bandeja/AvatarContacto";
import { formatearHora } from "@/lib/formato";
import Link from "next/link";
import { agruparPorDia, CANALES, ESTADOS_ENVIO, nombreContacto, quienEscribio, tiempoRestanteVentana } from "@/features/bandeja/presentacion";

const AUTOR = { negocio: "Enviado por vos" };

function Burbuja({ mensaje }) {
  const autor = quienEscribio(mensaje);
  const propio = autor !== "cliente";
  const falloEnvio = mensaje.estado === "FAILED";
  const contenido = mensaje.texto?.trim();

  return (
    <li className={`flex flex-col gap-0.5 ${propio ? "items-end" : "items-start"}`}>
      <div
        className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm lg:max-w-[70%] ${autor === "ia" ? "rounded-br-md bg-[#e0e0fa] text-texto" : autor === "negocio" ? "rounded-br-md bg-[#fde0ee] text-texto" : "rounded-bl-md border border-borde bg-white text-texto"} ${falloEnvio ? "outline outline-2 outline-error" : ""}`}
      >
        {contenido ? contenido : <span className="italic opacity-80">Mensaje que no es de texto ({mensaje.tipo}). Abrilo desde WhatsApp.</span>}
      </div>
      <p className="flex items-center gap-1.5 px-1 text-xs text-texto-suave">
        {autor === "ia" && <span className="rounded-full bg-[#6b5b9a] px-1.5 py-0.5 text-[10px] font-semibold text-white">IA</span>}
        {autor === "negocio" && <span>{AUTOR.negocio}</span>}
        <span>{formatearHora(mensaje.fecha)}</span>
        {propio && mensaje.estado && <span className={falloEnvio ? "font-semibold text-error-texto" : ""}>· {ESTADOS_ENVIO[mensaje.estado] ?? mensaje.estado}</span>}
      </p>
    </li>
  );
}

// Aviso en la línea de tiempo cuando la IA (o el cliente) dejó un pedido en Recibidos.
function AvisoPedido({ pedido }) {
  return (
    <li className="flex justify-center">
      <Link
        href={`/pedidos?pedido=${pedido.id}`}
        className="inline-flex items-center gap-1.5 rounded-full border border-borde bg-white px-3 py-1 text-xs font-semibold hover:bg-[#fde0ee] focus-visible:outline-2 focus-visible:outline-primario"
      >
        <Icono nombre="pedidos" className="size-3.5" />
        {pedido.origen === "whatsapp" ? "La IA creó un pedido en Recibidos" : "Pedido creado"}
      </Link>
    </li>
  );
}

// Caja para que el emprendedor le escriba al cliente (Enter envía, Shift+Enter hace un renglón nuevo).
function CajaRespuesta({ conversacion, onEnviar }) {
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);
  const restante = tiempoRestanteVentana(conversacion.ultimoEntrante);

  async function enviar() {
    const limpio = texto.trim();
    if (!limpio || enviando) return;
    setEnviando(true);
    setError(null);
    try {
      await onEnviar(limpio);
      setTexto("");
    } catch (e) {
      setError(e.message || "No pudimos enviar el mensaje. Probá de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  if (!restante) {
    return (
      <p className="border-t border-borde bg-white px-4 py-3 text-center text-xs text-texto-suave">
        Ventana cerrada: pasaron más de 24 horas desde el último mensaje del cliente. WhatsApp solo deja responder dentro de ese plazo: esperá a que escriba de nuevo.
      </p>
    );
  }
  return (
    <form
      onSubmit={(evento) => {
        evento.preventDefault();
        enviar();
      }}
      className="flex flex-col gap-2 border-t border-borde bg-[#faf9fb] p-3"
    >
      <div className="flex items-end gap-2 rounded-[1.75rem] border border-borde bg-white py-1.5 pl-4 pr-1.5 focus-within:outline-2 focus-within:outline-primario">
        <label htmlFor="respuesta-conversacion" className="sr-only">
          Escribí tu respuesta
        </label>
        <textarea
          id="respuesta-conversacion"
          rows={1}
          maxLength={1000}
          placeholder="Escribí tu respuesta…"
          value={texto}
          disabled={enviando}
          onChange={(evento) => setTexto(evento.target.value)}
          onKeyDown={(evento) => {
            if (evento.key === "Enter" && !evento.shiftKey) {
              evento.preventDefault();
              enviar();
            }
          }}
          className="max-h-28 min-h-9 flex-1 resize-none bg-transparent py-1.5 text-sm outline-none placeholder:text-texto-suave"
        />
        <button
          type="submit"
          disabled={!texto.trim() || enviando}
          aria-label={enviando ? "Enviando…" : "Enviar mensaje"}
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#211f27] text-white transition-colors hover:bg-primario-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario disabled:cursor-not-allowed disabled:opacity-40"
        >
          {enviando ? (
            <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-4" aria-hidden="true">
              <path d="M21 3 10 14 M21 3l-7 18-4-7-7-4z" />
            </svg>
          )}
        </button>
      </div>
      {error && (
        <p role="alert" className="px-2 text-sm text-error-texto">
          {error}
        </p>
      )}
      <p className="px-2 text-xs text-texto-suave">
        <span className="font-semibold text-[#05603d]">Ventana abierta</span> · quedan {restante} para responder
        {conversacion.iaActiva && " · si respondés vos, la IA se pausa en esta conversación"}
      </p>
    </form>
  );
}

// Columna central: cabecera del contacto + mensajes + caja de respuesta.
export default function ChatConversacion({ conversacion, mensajes, pedidos = [], cargando, onVolver, onVerPanel, onEnviar }) {
  const fin = useRef(null);
  const cantidad = mensajes.length;

  // Al abrir una conversación o llegar un mensaje nuevo, bajar hasta el último.
  useEffect(() => {
    fin.current?.scrollIntoView({ block: "end" });
  }, [conversacion.id, cantidad]);

  const nombre = nombreContacto(conversacion.contacto);
  const restanteEncabezado = tiempoRestanteVentana(conversacion.ultimoEntrante);
  // Mensajes y avisos de pedido mezclados por fecha.
  const lineaDeTiempo = [...mensajes.map((m) => ({ tipo: "mensaje", fecha: m.fecha, dato: m })), ...pedidos.map((p) => ({ tipo: "pedido", fecha: p.fecha, dato: p }))].sort((x, y) => new Date(x.fecha) - new Date(y.fecha));
  return (
    <section aria-label={`Conversación con ${nombre}`} className="flex min-h-0 flex-col bg-[#faf9fb]">
      <header className="flex items-center gap-3 border-b border-borde bg-white px-4 py-3">
        {onVolver && (
          <button
            type="button"
            onClick={onVolver}
            aria-label="Volver a las conversaciones"
            className="flex size-10 shrink-0 items-center justify-center rounded-control hover:bg-[#faf9fb] focus-visible:outline-2 focus-visible:outline-primario"
          >
            <Icono nombre="flechaIzquierda" />
          </button>
        )}
        <AvatarContacto contacto={conversacion.contacto} canal={conversacion.canal} tamano="size-10" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold">{nombre}</h2>
          <p className="truncate text-xs text-texto-suave">
            {(CANALES[conversacion.canal] ?? CANALES.whatsapp).etiqueta}
            {restanteEncabezado ? <span className="font-semibold text-[#05603d]"> · ventana abierta</span> : <span> · ventana cerrada</span>}
          </p>
        </div>
        {onVerPanel && (
          <button
            type="button"
            onClick={onVerPanel}
            className="h-10 shrink-0 rounded-control border border-borde bg-white px-3 text-sm font-semibold hover:bg-[#faf9fb] focus-visible:outline-2 focus-visible:outline-primario"
          >
            Ver ficha
          </button>
        )}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {cargando ? (
          <p role="status" className="py-8 text-center text-sm text-texto-suave">
            Cargando mensajes…
          </p>
        ) : mensajes.length === 0 ? (
          <p className="py-8 text-center text-sm text-texto-suave">Todavía no hay mensajes en esta conversación.</p>
        ) : (
          agruparPorDia(lineaDeTiempo).map((grupo) => (
            <div key={grupo.dia} className="flex flex-col gap-3 pb-3">
              <p className="mx-auto rounded-full border border-borde bg-white px-3 py-0.5 text-xs text-texto-suave">{grupo.dia}</p>
              <ul className="flex flex-col gap-3">
                {grupo.mensajes.map((item) => (item.tipo === "pedido" ? <AvisoPedido key={`p-${item.dato.id}`} pedido={item.dato} /> : <Burbuja key={item.dato.id} mensaje={item.dato} />))}
              </ul>
            </div>
          ))
        )}
        <div ref={fin} />
      </div>

      <CajaRespuesta key={conversacion.id} conversacion={conversacion} onEnviar={onEnviar} />
    </section>
  );
}
