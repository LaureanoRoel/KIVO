"use client";

import { useEffect, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import Icono from "@/components/atomos/Icono";
import { useSesion } from "@/features/auth/SesionContext";
import { esquemaPregunta, MAXIMO_PREGUNTA } from "@/features/asistente/esquemas";
import RespuestaAsistente from "@/features/asistente/RespuestaAsistente";
import { preguntarAlAsistente } from "@/services/asistente";

// Las sugerencias del nuevo diseño.
const SUGERENCIAS = ["¿Qué te puedo pedir que hagas?", "¿Cuál es mi producto más vendido?", "¿Qué cobros deberían preocuparme hoy?"];
// Si la respuesta tarda más que esto, se avisa por qué: la API (Render gratis) se duerme a los 15 minutos sin uso y
// la primera consulta tarda cerca de un minuto en despertarla.
const AVISAR_DEMORA_MS = 8000;

const burbujaAsistente = "min-w-0 flex-1 rounded-2xl rounded-tl-md border px-4 py-3";

function Avatar() {
  return (
    <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-borde bg-superficie">
      <Icono nombre="destello" className="size-5" />
    </span>
  );
}

function Mensaje({ mensaje }) {
  if (mensaje.de === "vos") {
    return (
      <li className="flex justify-end">
        <p className="max-w-[85%] rounded-2xl rounded-br-md bg-turquesa px-4 py-3 break-words text-texto">
          <span className="sr-only">Vos: </span>
          {mensaje.texto}
        </p>
      </li>
    );
  }
  const estilo = {
    asistente: "border-borde bg-superficie/90 backdrop-blur-sm",
    aviso: "border-borde bg-superficie/90 ring-2 ring-lila-fuerte/40 backdrop-blur-sm",
    error: "border-error-suave bg-error-suave text-error-texto",
  }[mensaje.de];
  return (
    <li className="flex items-start gap-3">
      <Avatar />
      <div className={`${burbujaAsistente} ${estilo}`}>
        <span className="sr-only">Asistente: </span>
        {mensaje.respuesta ? <RespuestaAsistente respuesta={mensaje.respuesta} /> : <p>{mensaje.texto}</p>}
      </div>
    </li>
  );
}

// Mientras piensa: tres puntitos. Si tarda, se explica por qué (el servidor se está despertando).
function Pensando() {
  const [demorado, setDemorado] = useState(false);
  useEffect(() => {
    const temporizador = setTimeout(() => setDemorado(true), AVISAR_DEMORA_MS);
    return () => clearTimeout(temporizador);
  }, []);
  return (
    <li className="flex items-start gap-3" role="status">
      <Avatar />
      <div className={`${burbujaAsistente} border-borde bg-superficie/90 backdrop-blur-sm`}>
        <span className="sr-only">El asistente está pensando…</span>
        <span aria-hidden="true" className="flex h-6 items-center gap-1.5">
          {[0, 150, 300].map((demora) => (
            <span key={demora} className="size-2 animate-bounce rounded-full bg-texto-suave motion-reduce:animate-none" style={{ animationDelay: `${demora}ms` }} />
          ))}
        </span>
        {demorado && (
          <p className="mt-2 text-sm text-texto-suave">
            Está tardando más de lo normal. Si nadie usó la app en un rato, el servidor tarda hasta un minuto en despertarse.
          </p>
        )}
      </div>
    </li>
  );
}

// La charla. Va aparte para empezar de cero al cambiar de emprendimiento (key en la pantalla): cada uno tiene sus
// propios datos.
function Charla({ emprendimientoId }) {
  const [mensajes, setMensajes] = useState([]); // [{ id, de: "vos" | "asistente" | "aviso" | "error", texto?, respuesta? }]
  const [pensando, setPensando] = useState(false);
  const siguienteId = useRef(0);
  const final = useRef(null);
  const {
    register,
    handleSubmit,
    reset,
    setFocus,
    formState: { errors },
  } = useForm({ resolver: zodResolver(esquemaPregunta), defaultValues: { pregunta: "" } });
  const conCharla = mensajes.length > 0 || pensando;

  const sumar = (mensaje) => setMensajes((anteriores) => [...anteriores, { id: siguienteId.current++, ...mensaje }]);

  // Cada mensaje nuevo queda a la vista, arriba de la caja para escribir (scroll-mb del marcador final).
  useEffect(() => {
    if (!conCharla) return;
    const suave = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    final.current?.scrollIntoView({ block: "end", behavior: suave ? "smooth" : "auto" });
  }, [mensajes, pensando, conCharla]);

  async function preguntar({ pregunta }) {
    if (pensando) return;
    sumar({ de: "vos", texto: pregunta });
    reset({ pregunta: "" });
    setPensando(true);
    try {
      sumar({ de: "asistente", respuesta: await preguntarAlAsistente(emprendimientoId, pregunta) });
    } catch (error) {
      sumar({ de: error.name === "NoDisponible" ? "aviso" : "error", texto: error.message || "No pudimos hablar con el asistente. Probá de nuevo en un rato." });
    } finally {
      setPensando(false);
      setFocus("pregunta");
    }
  }

  function nuevaCharla() {
    setMensajes([]);
    setFocus("pregunta");
  }

  return (
    <div className="mx-auto flex w-full max-w-[52rem] flex-1 flex-col px-4 pt-6 sm:px-6 lg:px-8 lg:pt-10">
      {conCharla ? (
        // Con la charla empezada, el título se achica arriba y deja lugar a los mensajes.
        <header className="flex items-center justify-between gap-3 border-b border-borde/70 pb-4">
          <h1 className="flex items-center gap-2 font-titular text-2xl leading-tight font-bold">
            <Icono nombre="destello" className="size-6" />
            Tu asistente
          </h1>
          <button
            type="button"
            onClick={nuevaCharla}
            disabled={pensando}
            className="flex min-h-tactil shrink-0 items-center rounded-control px-3 text-sm font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-primario disabled:opacity-50"
          >
            Nueva charla
          </button>
        </header>
      ) : (
        <header className="flex flex-col items-center gap-4 pt-4 text-center lg:pt-10">
          <Icono nombre="destello" className="size-10" />
          {/* text-balance reparte las palabras parejo entre los renglones (queda mejor en el celular); desde lg,
              text-wrap corta como el diseño: "Preguntale lo que quieras a tu" / "asistente". */}
          <h1 className="max-w-3xl font-titular text-4xl leading-[1.08] font-bold text-balance sm:text-5xl lg:text-[3.2rem] lg:text-wrap">
            Preguntale lo que quieras a tu asistente
          </h1>
          <p className="max-w-xl text-base text-asistente-texto">Usa los datos de tus pedidos, catálogo y cobros para ayudarte a decidir.</p>
        </header>
      )}

      {conCharla && (
        <ol role="log" aria-label="Conversación con el asistente" className="flex flex-col gap-4 py-6">
          {mensajes.map((mensaje) => (
            <Mensaje key={mensaje.id} mensaje={mensaje} />
          ))}
          {pensando && <Pensando />}
        </ol>
      )}
      <div ref={final} className="scroll-mb-48" />

      {/* Empuja las sugerencias y la caja para escribir hasta abajo */}
      <div className="min-h-10 flex-1" />

      {/* Abajo y siempre a mano: en el celular queda arriba de la barra de navegación (~4,5rem). Con la charla
          empezada lleva el fondo de la página, para que los mensajes no se vean por detrás al hacer scroll. */}
      <div
        className={`sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] flex flex-col gap-3 pt-3 pb-4 lg:bottom-0 lg:pb-8 ${
          conCharla ? "bg-linear-to-t from-fondo from-75% to-transparent" : ""
        }`}
      >
        {!conCharla && (
          <section aria-labelledby="t-sugerencias" className="flex flex-col gap-2">
            <h2 id="t-sugerencias" className="text-sm font-semibold text-asistente-texto">
              Sugerencias para preguntarle a la IA
            </h2>
            <ul className="grid gap-2 sm:grid-cols-3 sm:gap-3">
              {SUGERENCIAS.map((sugerencia) => (
                <li key={sugerencia} className="flex">
                  <button
                    type="button"
                    onClick={() => preguntar({ pregunta: sugerencia })}
                    className="flex min-h-tactil w-full items-center rounded-xl border border-borde bg-superficie/75 px-4 py-3 text-left text-[15px] font-medium backdrop-blur-sm hover:bg-superficie focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario"
                  >
                    {sugerencia}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <form onSubmit={handleSubmit(preguntar)} noValidate className="flex flex-col gap-1.5">
          <label htmlFor="pregunta" className="sr-only">
            Tu pregunta para el asistente
          </label>
          {/* focus-within: el borde de la caja muestra el foco aunque el foco esté en el campo de adentro */}
          <div
            className={`flex items-center gap-2 rounded-xl border bg-superficie p-1.5 pl-4 shadow-sm focus-within:outline-2 focus-within:outline-offset-1 ${
              errors.pregunta ? "border-error focus-within:outline-error" : "border-borde focus-within:outline-primario"
            }`}
          >
            <input
              id="pregunta"
              type="text"
              autoComplete="off"
              maxLength={MAXIMO_PREGUNTA}
              placeholder="Preguntame sobre tus ventas, stock o clientas"
              aria-invalid={errors.pregunta ? true : undefined}
              aria-describedby={errors.pregunta ? "pregunta-error" : "aviso-privacidad"}
              className="min-w-0 flex-1 bg-transparent py-2 text-base text-texto placeholder:text-texto-suave focus:outline-none"
              {...register("pregunta")}
            />
            <button
              type="submit"
              disabled={pensando}
              aria-label="Enviar pregunta"
              className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-turquesa text-texto hover:bg-turquesa-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Icono nombre="enviar" />
            </button>
          </div>
          {errors.pregunta && (
            <p id="pregunta-error" role="alert" className="text-sm text-error-texto">
              {errors.pregunta.message}
            </p>
          )}
        </form>

        {/* Aviso de privacidad. Backend no le manda los datos a Gemini. */}
        <p id="aviso-privacidad" className="flex items-start justify-center gap-1.5 text-center text-xs text-asistente-texto">
          <Icono nombre="candado" className="mt-px size-3.5" />
          <span>
            Tu pregunta se envía a Gemini, la IA de Google, para entenderla. Los datos de tu emprendimiento se consultan acá y no se le mandan. No escribas
            contraseñas ni datos de tarjetas.
          </span>
        </p>
      </div>
    </div>
  );
}

// Asistente IA (nuevo diseño: "Conectá con tus clientes" → Asistente IA). Arriba, el título grande; abajo, las
// sugerencias y la caja para preguntar, sobre un brillo verde. Las respuestas son texto o tarjetas con los datos
// del emprendimiento activo (POST /api/assistant, #216).
export default function PantallaAsistente() {
  const { emprendimientoActivo } = useSesion();
  return (
    <main className="relative isolate flex flex-1 flex-col">
      {/* El brillo del fondo, detrás de todo. bg-radial es un degradé circular: del verde (from) al amarillo pálido
          (via) y a transparente (to) en el 70 % del radio. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute top-[58%] left-1/2 h-[46rem] w-[66rem] -translate-x-1/2 -translate-y-1/2 bg-radial from-asistente-brillo from-5% via-asistente-halo/80 via-45% to-transparent to-72%" />
      </div>
      <Charla key={emprendimientoActivo.id} emprendimientoId={emprendimientoActivo.id} />
    </main>
  );
}
