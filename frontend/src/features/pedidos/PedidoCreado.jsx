"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { clasesBoton } from "@/components/atomos/Boton";
import Icono from "@/components/atomos/Icono";
import { InsigniaCobro } from "@/features/pedidos/Insignias";
import { entregaCorta, mailConResumen, renglonesDelPedido, resumenParaCompartir, whatsappConResumen } from "@/features/pedidos/compartir";
import { formatearMoneda } from "@/lib/formato";

// Botón blanco de cada opción para compartir (48 px de alto, como pide la guía de accesibilidad).
const botonOpcion =
  "inline-flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-control border border-borde bg-superficie px-4 text-sm font-semibold text-texto hover:bg-fondo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario disabled:cursor-not-allowed disabled:opacity-50";

function Opcion({ fondo, icono, titulo, descripcion, children }) {
  return (
    <li className={`flex flex-col gap-3 rounded-control p-4 sm:flex-row sm:items-center sm:justify-between ${fondo}`}>
      <div className="flex min-w-0 items-start gap-3">
        <Icono nombre={icono} className="mt-0.5 size-5" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-sm font-semibold">{titulo}</p>
          <div className="text-xs text-texto-suave">{descripcion}</div>
        </div>
      </div>
      <div className="flex shrink-0 gap-2">{children}</div>
    </li>
  );
}

// "¡Pedido creado!" (nuevo diseño): reemplaza al formulario, así el mismo pedido no se puede guardar dos veces.
// Muestra el resumen y deja compartirlo con el cliente.
export default function PedidoCreado({ pedido, nombreEmprendimiento }) {
  const titulo = useRef(null);
  const [copiado, setCopiado] = useState(null); // "ok" | "error"
  const resumen = resumenParaCompartir(pedido, nombreEmprendimiento);

  // El foco va al título: quien usa lector de pantalla escucha que se creó, y la pantalla sube hasta arriba.
  useEffect(() => {
    titulo.current?.focus();
  }, []);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(resumen);
      setCopiado("ok");
    } catch {
      setCopiado("error");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1 rounded-tarjeta bg-exito-suave p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-exito-texto">Guardado en Recibidos</p>
        <h1 ref={titulo} tabIndex={-1} className="text-titulo focus:outline-none">
          ¡Pedido creado!
        </h1>
        <p className="text-sm text-texto-suave">Todo listo para compartir los detalles.</p>
      </div>

      <section aria-label="Resumen del pedido" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <p className="min-w-0 truncate text-xl font-semibold">{pedido.cliente?.nombre ?? "Sin cliente"}</p>
          <p className="shrink-0 text-sm text-texto-suave">#{pedido.numero}</p>
        </div>
        <ul className="flex flex-col gap-0.5 text-sm">
          {renglonesDelPedido(pedido.items).map((renglon) => (
            <li key={renglon}>{renglon}</li>
          ))}
        </ul>
        <p className="text-sm text-texto-suave">{entregaCorta(pedido)}</p>
        {pedido.modalidadEntrega === "envio" && pedido.direccion && <p className="text-sm text-texto-suave">{pedido.direccion}</p>}
        <div className="flex items-center justify-between gap-3">
          <p className="text-3xl font-bold tabular-nums">{formatearMoneda(pedido.total)}</p>
          <InsigniaCobro estadoCobro={pedido.estadoCobro} />
        </div>
      </section>

      <section aria-labelledby="compartir-titulo" className="flex flex-col gap-3">
        <h2 id="compartir-titulo" className="text-base font-semibold">
          Compartí los detalles
        </h2>
        <ul className="flex flex-col gap-3">
          <Opcion
            fondo="bg-acento-suave"
            icono="whatsapp"
            titulo="Enviar comprobante"
            descripcion={
              <>
                <p>Mandale el resumen por WhatsApp, o copialo para otro chat.</p>
                {/* Siempre presente (vacío al principio) para que el lector de pantalla anuncie el cambio. */}
                <p role="status" className={copiado ? `mt-1 font-semibold ${copiado === "ok" ? "text-exito-texto" : "text-error-texto"}` : ""}>
                  {copiado === "ok" ? "¡Copiado! Pegalo en el chat que quieras." : copiado === "error" ? "No pudimos copiarlo. Probá de nuevo." : ""}
                </p>
              </>
            }
          >
            <button type="button" onClick={copiar} className={botonOpcion}>
              <Icono nombre="copiar" className="size-4" />
              Copiar
            </button>
            <a
              href={whatsappConResumen(pedido.cliente?.telefono, resumen)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Enviar el resumen por WhatsApp${pedido.cliente ? ` a ${pedido.cliente.nombre}` : ""}`}
              className={botonOpcion}
            >
              Enviar
              <Icono nombre="flechaDerecha" className="size-4" />
            </a>
          </Opcion>
          <Opcion
            fondo="bg-lila-suave"
            icono="enlace"
            titulo="Compartir link de seguimiento"
            descripcion={
              <>
                <p>Enviá el seguimiento del pedido.</p>
                <p id="seguimiento-nota" className="mt-1">
                  Todavía no está disponible.
                </p>
              </>
            }
          >
            <button type="button" disabled aria-describedby="seguimiento-nota" className={botonOpcion}>
              <Icono nombre="copiar" className="size-4" />
              Copiar
            </button>
          </Opcion>
          <Opcion fondo="bg-primario-suave" icono="correo" titulo="Enviar por mail" descripcion={<p>Se abre tu correo con el resumen: elegí a quién mandárselo.</p>}>
            <a href={mailConResumen(pedido, nombreEmprendimiento, resumen)} aria-label="Enviar el resumen por mail" className={botonOpcion}>
              Enviar
              <Icono nombre="flechaDerecha" className="size-4" />
            </a>
          </Opcion>
        </ul>
      </section>

      <div className="flex flex-col gap-2">
        <Link href="/pedidos" className={clasesBoton({ anchoCompleto: true })}>
          Listo, volver a pedidos
        </Link>
        <p className="text-center text-xs text-texto-suave">El pedido queda en Recibidos. El stock se descuenta cuando lo confirmás.</p>
      </div>
    </div>
  );
}
