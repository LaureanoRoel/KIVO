"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import Icono from "@/components/atomos/Icono";
import Interruptor from "@/components/atomos/Interruptor";
import { esquemaMensaje, MAXIMO_MENSAJE } from "@/features/bandeja/esquemas";
import { AUTORES, formatearTelefono, nombreDe, puedeResponder } from "@/features/bandeja/presentacion";
import { formatearDia, formatearHora } from "@/lib/formato";
import { actualizarConversacion, enviarMensaje, obtenerMensajes } from "@/services/bandeja";

// Los mensajes nuevos llegan solos por WhatsApp: se vuelven a pedir cada tanto mientras la charla está abierta.
const CADA_MS = 10000;

const burbuja = {
  cliente: "self-start rounded-bl-md border border-borde bg-superficie",
  ia: "self-end rounded-br-md bg-lila",
  vos: "self-end rounded-br-md bg-turquesa",
};
// Color de la hora en cada burbuja: el gris suave no llega a 4,5:1 sobre el turquesa (2,7:1), ahí va el texto oscuro.
const colorHora = { cliente: "text-texto-suave", ia: "text-lila-texto", vos: "text-texto" };
const ESTADO_ENVIO = { sent: "Enviado", delivered: "Entregado", read: "Leído", failed: "No se pudo enviar" };

// El mensaje que acaba de mandar el emprendedor, para mostrarlo ya (el próximo refresco trae el guardado en backend).
// Va afuera del componente: la fecha y la hora cambian en cada llamada, y React pide que el render no dependa de eso.
const mensajePropio = (texto) => ({ id: `enviado-${Date.now()}`, entrante: false, autor: "vos", tipo: "text", texto, estado: "sent", fecha: new Date().toISOString() });

function Burbuja({ mensaje, nombre }) {
  const quien = AUTORES[mensaje.autor];
  return (
    <li className={`flex max-w-[85%] flex-col gap-0.5 rounded-2xl px-3.5 py-2 text-texto ${burbuja[mensaje.autor]}`}>
      <span className="sr-only">{quien ?? nombre}: </span>
      {mensaje.autor === "ia" && (
        <span aria-hidden="true" className="text-[11px] font-semibold text-lila-texto">
          Respuesta de la IA
        </span>
      )}
      <span className="break-words whitespace-pre-line">{mensaje.texto || "Mensaje sin texto (foto, audio u otro archivo)"}</span>
      <span className={`self-end text-[11px] ${colorHora[mensaje.autor]}`}>
        {formatearHora(mensaje.fecha)}
        {!mensaje.entrante && ESTADO_ENVIO[mensaje.estado] && ` · ${ESTADO_ENVIO[mensaje.estado]}`}
      </span>
    </li>
  );
}

// Una charla: arriba el contacto y el interruptor de la IA; en el medio los mensajes (con el día cuando cambia);
// abajo la caja para contestar. WhatsApp solo deja escribir hasta 24 h después del último mensaje del cliente, y si
// contesta el emprendedor, backend apaga la IA en esa charla.
export default function Conversacion({ conversacion, emprendimientoId, onVolver, onCambio, className = "" }) {
  const { contacto } = conversacion;
  const nombre = nombreDe(contacto);
  const [mensajes, setMensajes] = useState({ cargando: true, error: null, lista: [] });
  const [ia, setIa] = useState({ cambiando: false, error: null });
  const contenedor = useRef(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(esquemaMensaje), defaultValues: { mensaje: "" } });

  useEffect(() => {
    let vigente = true;
    const cargar = () =>
      obtenerMensajes(emprendimientoId, conversacion.id)
        .then((lista) => vigente && setMensajes({ cargando: false, error: null, lista }))
        .catch((error) => vigente && setMensajes((actual) => ({ ...actual, cargando: false, error: error.message })));
    cargar();
    const intervalo = setInterval(() => document.visibilityState === "visible" && cargar(), CADA_MS);
    return () => {
      vigente = false;
      clearInterval(intervalo);
    };
  }, [emprendimientoId, conversacion.id]);

  // Al abrirla queda leída (y se descuenta del contador de la barra).
  const noLeidos = conversacion.noLeidos;
  useEffect(() => {
    if (noLeidos === 0) return;
    actualizarConversacion(emprendimientoId, conversacion.id, { leida: true })
      .then(() => onCambio({ noLeidos: 0 }))
      .catch(() => {}); // si no se pudo marcar, queda como estaba
  }, [emprendimientoId, conversacion.id, noLeidos, onCambio]);

  // El último mensaje queda a la vista (scroll de la caja de mensajes, no de la página).
  const cantidad = mensajes.lista.length;
  useEffect(() => {
    if (contenedor.current) contenedor.current.scrollTop = contenedor.current.scrollHeight;
  }, [cantidad]);

  async function cambiarIa(valor) {
    setIa({ cambiando: true, error: null });
    try {
      const respuesta = await actualizarConversacion(emprendimientoId, conversacion.id, { iaActiva: valor });
      onCambio({ iaActiva: respuesta.iaActiva ?? valor });
      setIa({ cambiando: false, error: null });
    } catch (error) {
      setIa({ cambiando: false, error: error.message });
    }
  }

  async function enviar({ mensaje }) {
    try {
      await enviarMensaje(emprendimientoId, conversacion.id, mensaje);
      const nuevo = mensajePropio(mensaje);
      setMensajes((actual) => ({ ...actual, lista: [...actual.lista, nuevo] }));
      onCambio({ iaActiva: false, ultimoMensaje: nuevo, ultimoMensajeEn: nuevo.fecha });
      reset({ mensaje: "" });
    } catch (error) {
      setError("root", { message: error.message || "No pudimos enviar el mensaje. Probá de nuevo." });
    }
  }

  const abierta = puedeResponder(conversacion);

  return (
    <section aria-labelledby="t-conversacion" className={`flex min-h-0 flex-col overflow-hidden rounded-tarjeta border border-borde bg-superficie ${className}`}>
      <header className="flex items-center gap-2 border-b border-borde p-2 pl-3">
        <button
          type="button"
          onClick={onVolver}
          aria-label="Volver a las charlas"
          className="flex size-tactil shrink-0 items-center justify-center rounded-control hover:bg-fondo focus-visible:outline-2 focus-visible:outline-primario lg:hidden"
        >
          <Icono nombre="flechaIzquierda" />
        </button>
        <div className="min-w-0 flex-1">
          <h2 id="t-conversacion" className="truncate font-semibold">
            {nombre}
          </h2>
          {contacto.nombre && <p className="truncate text-xs text-texto-suave">{formatearTelefono(contacto.telefono)}</p>}
        </div>
        <div className="flex shrink-0 items-center">
          <span aria-hidden="true" className="text-sm font-medium">
            <span className="sm:hidden">IA</span>
            <span className="max-sm:hidden">Responde la IA</span>
          </span>
          <Interruptor activo={conversacion.iaActiva} onCambiar={cambiarIa} etiqueta="Responde la IA" disabled={ia.cambiando} />
        </div>
      </header>
      {ia.error && (
        <p role="alert" className="border-b border-borde bg-error-suave px-3 py-2 text-sm text-error-texto">
          {ia.error}
        </p>
      )}

      <ol ref={contenedor} aria-label={`Mensajes con ${nombre}`} className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto bg-fondo p-3 sm:p-4">
        {mensajes.cargando && <li className="self-center text-sm text-texto-suave">Cargando los mensajes…</li>}
        {mensajes.error && (
          <li role="alert" className="self-center rounded-control bg-error-suave px-3 py-2 text-sm text-error-texto">
            {mensajes.error}
          </li>
        )}
        {mensajes.lista.map((mensaje, indice) => {
          const dia = formatearDia(mensaje.fecha);
          const nuevoDia = indice === 0 || formatearDia(mensajes.lista[indice - 1].fecha) !== dia;
          return (
            <Fragment key={mensaje.id ?? indice}>
              {nuevoDia && (
                <li aria-hidden="true" className="my-1 self-center rounded-full bg-superficie px-3 py-0.5 text-xs font-medium text-texto-suave">
                  {dia}
                </li>
              )}
              <Burbuja mensaje={mensaje} nombre={nombre} />
            </Fragment>
          );
        })}
      </ol>

      {abierta ? (
        <form onSubmit={handleSubmit(enviar)} noValidate className="flex flex-col gap-1.5 border-t border-borde p-3">
          {conversacion.iaActiva && <p className="text-xs text-texto-suave">Si contestás vos, la IA deja de responder en esta charla.</p>}
          <label htmlFor="mensaje" className="sr-only">
            Tu respuesta para {nombre}
          </label>
          <div
            className={`flex items-center gap-2 rounded-xl border bg-superficie p-1.5 pl-3 focus-within:outline-2 focus-within:outline-offset-1 ${
              errors.mensaje || errors.root ? "border-error focus-within:outline-error" : "border-borde focus-within:outline-primario"
            }`}
          >
            <input
              id="mensaje"
              type="text"
              autoComplete="off"
              maxLength={MAXIMO_MENSAJE}
              placeholder="Escribile a tu cliente"
              aria-invalid={errors.mensaje ? true : undefined}
              aria-describedby={errors.mensaje || errors.root ? "mensaje-error" : undefined}
              className="min-w-0 flex-1 bg-transparent py-2 text-base text-texto placeholder:text-texto-suave focus:outline-none"
              {...register("mensaje")}
            />
            <button
              type="submit"
              disabled={isSubmitting}
              aria-label="Enviar mensaje"
              className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-turquesa text-texto hover:bg-turquesa-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Icono nombre="enviar" />
            </button>
          </div>
          {(errors.mensaje || errors.root) && (
            <p id="mensaje-error" role="alert" className="text-sm text-error-texto">
              {errors.mensaje?.message ?? errors.root.message}
            </p>
          )}
        </form>
      ) : (
        <p className="border-t border-borde p-3 text-sm text-texto-suave">
          Pasaron más de 24 horas desde el último mensaje del cliente: WhatsApp no deja escribirle hasta que vuelva a escribir.
        </p>
      )}
    </section>
  );
}
