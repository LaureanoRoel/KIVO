import Icono from "@/components/atomos/Icono";
import { cuando, ETAPAS_CONTACTO, nombreDe, vistaPrevia } from "@/features/bandeja/presentacion";
import { iniciales } from "@/lib/formato";

const filtro = (activo) =>
  `min-h-tactil rounded-control px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario ${
    activo ? "bg-primario text-white" : "hover:bg-fondo"
  }`;

// La lista de charlas, la más reciente arriba: nombre (o teléfono), cuándo, el último mensaje, la etapa del contacto, si
// responde la IA y cuántos mensajes hay sin leer.
export default function ListaConversaciones({ conversaciones, seleccionadaId, onElegir, soloNoLeidas, onSoloNoLeidas, noLeidas, className = "" }) {
  return (
    <section aria-labelledby="t-charlas" className={`flex min-h-0 flex-col overflow-hidden rounded-tarjeta border border-borde bg-superficie ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borde p-3">
        <h2 id="t-charlas" className="font-semibold">
          Charlas
        </h2>
        <div role="group" aria-label="Filtrar charlas" className="flex gap-1">
          <button type="button" aria-pressed={!soloNoLeidas} onClick={() => onSoloNoLeidas(false)} className={filtro(!soloNoLeidas)}>
            Todas
          </button>
          <button type="button" aria-pressed={soloNoLeidas} onClick={() => onSoloNoLeidas(true)} className={filtro(soloNoLeidas)}>
            Sin leer · {noLeidas}
          </button>
        </div>
      </div>
      {conversaciones.length === 0 ? (
        <p className="p-4 text-sm text-texto-suave">No hay charlas sin leer.</p>
      ) : (
        <ul className="min-h-0 flex-1 divide-y divide-borde overflow-y-auto">
          {conversaciones.map((conversacion) => {
            const { contacto } = conversacion;
            const elegida = conversacion.id === seleccionadaId;
            const nombre = nombreDe(contacto);
            return (
              <li key={conversacion.id}>
                <button
                  type="button"
                  onClick={() => onElegir(conversacion.id)}
                  aria-current={elegida ? "true" : undefined}
                  className={`flex w-full items-start gap-3 px-3 py-3 text-left hover:bg-fondo focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primario ${
                    elegida ? "bg-acento-suave" : ""
                  }`}
                >
                  <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primario-suave text-sm font-semibold">
                    {contacto.nombre?.trim() ? iniciales(contacto.nombre) : <Icono nombre="burbuja" className="size-5" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={`truncate ${conversacion.noLeidos ? "font-bold" : "font-semibold"}`}>{nombre}</span>
                      {conversacion.ultimoMensajeEn && <span className="shrink-0 text-xs text-texto-suave">{cuando(conversacion.ultimoMensajeEn)}</span>}
                    </span>
                    <span className={`mt-0.5 block truncate text-sm ${conversacion.noLeidos ? "text-texto" : "text-texto-suave"}`}>{vistaPrevia(conversacion.ultimoMensaje)}</span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${ETAPAS_CONTACTO[contacto.etapa].clases}`}>{ETAPAS_CONTACTO[contacto.etapa].etiqueta}</span>
                      {conversacion.iaActiva && <span className="rounded-full bg-lila px-2 py-0.5 text-[11px] font-medium text-lila-texto">Responde la IA</span>}
                      {conversacion.noLeidos > 0 && (
                        <span className="ml-auto flex min-w-5 items-center justify-center rounded-full bg-primario px-1.5 text-[11px] font-semibold text-white tabular-nums">
                          {conversacion.noLeidos}
                          <span className="sr-only"> {conversacion.noLeidos === 1 ? "mensaje sin leer" : "mensajes sin leer"}</span>
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
