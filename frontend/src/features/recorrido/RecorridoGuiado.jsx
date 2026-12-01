"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Boton from "@/components/atomos/Boton";
import Ilustracion from "@/features/recorrido/Ilustracion";
import { AREAS, textoDe } from "@/features/recorrido/pasos";

// Velo: el casi negro del texto (#211F27) al 55 %, el mismo en los pasos con marco y en los centrados.
const VELO = "rgb(33 31 39 / 0.55)";
const AIRE = 8; // entre lo enmarcado y el marco
const SEPARACION = 16; // entre el marco y la tarjeta
const ESPERA_PLAN_B = 1200; // ms: si lo principal no aparece en este tiempo, sirve el plan B
const ESPERA_MAXIMA = 5000; // ms: si no aparece nada, la tarjeta va centrada (sin marco)

// El primer elemento visible que cumple el selector: lo oculto (hidden, lg:hidden…) mide 0 y se saltea, así sirve
// el mismo nombre para la versión de escritorio y la de celular.
function primeroVisible(selector) {
  for (const elemento of document.querySelectorAll(selector)) {
    const { width, height } = elemento.getBoundingClientRect();
    if (width > 0 && height > 0 && getComputedStyle(elemento).visibility !== "hidden") return elemento;
  }
  return null;
}

// Si no se ve entero, lo trae a la vista dejando lugar para la tarjeta. En el celular la tarjeta ocupa casi la mitad
// de abajo de la pantalla: lo enmarcado va arriba de todo. En escritorio (o tablet), a un cuarto de la pantalla; la
// barra inferior de la tablet ocupa ~88 px. Lo fijo (barra lateral, barra inferior) no se mueve con el scroll.
function llevarALaVista(elemento) {
  // Adentro de una caja con scroll propio (ej. la barra lateral en una pantalla baja): primero se desplaza esa caja.
  for (let e = elemento.parentElement; e && e !== document.body; e = e.parentElement) {
    const estilo = getComputedStyle(e);
    if (/(auto|scroll)/.test(estilo.overflowY) && e.scrollHeight > e.clientHeight) {
      const r = elemento.getBoundingClientRect();
      const c = e.getBoundingClientRect();
      if (r.bottom > c.bottom - 8) e.scrollTop += r.bottom - c.bottom + 16;
      else if (r.top < c.top + 8) e.scrollTop -= c.top - r.top + 16;
      break;
    }
  }
  for (let e = elemento; e && e !== document.body; e = e.parentElement) {
    if (getComputedStyle(e).position === "fixed") return;
  }
  const caja = elemento.getBoundingClientRect();
  const alto = window.innerHeight;
  const celular = window.innerWidth < 640;
  const limiteAbajo = celular ? alto * 0.5 : alto - (window.innerWidth < 1024 ? 88 : 16);
  if (caja.top >= 16 && caja.bottom <= limiteAbajo) return;
  const util = limiteAbajo - 16;
  const destino = celular || caja.height > util * 0.6 ? 16 : util * 0.25;
  window.scrollBy({ top: caja.top - destino, behavior: "auto" });
}

const limitar = (valor, minimo, maximo) => Math.min(Math.max(valor, minimo), Math.max(minimo, maximo));

// Dónde va la tarjeta: primero del lado que pide el paso, después abajo, arriba, a la derecha o a la izquierda del
// marco, donde entre completa. Si lo enmarcado es enorme y no entra en ningún lado, va abajo a la derecha, encima.
function ubicarTarjeta(hueco, tarjeta, ventana, lado) {
  const margen = ventana.ancho < 640 ? 12 : 16;
  if (!hueco) return { top: (ventana.alto - tarjeta.alto) / 2, left: (ventana.ancho - tarjeta.ancho) / 2 };
  const x = limitar(hueco.left, margen, ventana.ancho - tarjeta.ancho - margen);
  const y = limitar(hueco.top, margen, ventana.alto - tarjeta.alto - margen);
  const lados = {
    abajo: hueco.top + hueco.height + SEPARACION + tarjeta.alto <= ventana.alto - margen && { top: hueco.top + hueco.height + SEPARACION, left: x },
    arriba: hueco.top - SEPARACION - tarjeta.alto >= margen && { top: hueco.top - SEPARACION - tarjeta.alto, left: x },
    derecha: hueco.left + hueco.width + SEPARACION + tarjeta.ancho <= ventana.ancho - margen && { top: y, left: hueco.left + hueco.width + SEPARACION },
    izquierda: hueco.left - SEPARACION - tarjeta.ancho >= margen && { top: y, left: hueco.left - SEPARACION - tarjeta.ancho },
  };
  for (const nombre of [lado, "abajo", "arriba", "derecha", "izquierda"]) {
    if (nombre && lados[nombre]) return lados[nombre];
  }
  return { top: ventana.alto - tarjeta.alto - margen, left: ventana.ancho - tarjeta.ancho - margen };
}

// Recorrido guiado: oscurece la app, enmarca una parte (un recuadro con borde blanco y rosa, sin velo encima) y al
// lado muestra la tarjeta con qué es y cómo se usa. El marco es un div con una sombra enorme del color del velo:
// la sombra tapa todo menos el hueco. La app de atrás queda inerte (MarcoApp), así que solo se usa la tarjeta:
// Siguiente / Anterior (o las flechas del teclado) y Omitir (o Escape).
export default function RecorridoGuiado({ paso, numero, total, rutaActual, esEscritorio, nombre, onSiguiente, onAnterior, onOmitir }) {
  const idTitulo = useId();
  const idTexto = useId();
  const tarjeta = useRef(null);
  const botonPrincipal = useRef(null);
  const [busqueda, setBusqueda] = useState({ pasoId: null, objetivo: null });
  const [intento, setIntento] = useState(0); // se vuelve a buscar si lo enmarcado desaparece (la pantalla se redibujó)
  const [medida, setMedida] = useState({ objetivo: null, caja: null, ruta: null });
  const [ventana, setVentana] = useState(() => ({ ancho: window.innerWidth, alto: window.innerHeight }));
  const [tamTarjeta, setTamTarjeta] = useState(null);

  const enRuta = !paso.ruta || paso.ruta === rutaActual;
  const conObjetivo = Boolean(paso.objetivo);
  const objetivo = conObjetivo && busqueda.pasoId === paso.id ? busqueda.objetivo : null;
  const listo = enRuta && (!conObjetivo || busqueda.pasoId === paso.id);
  const cajaActual = objetivo && medida.objetivo === objetivo ? medida.caja : null;
  // Mientras busca lo del paso nuevo en la misma pantalla, el marco se queda donde estaba (así no parpadea). Si la
  // pantalla cambió, va el velo con desenfoque hasta que cargue.
  const cajaPrevia = conObjetivo && !cajaActual && (!listo || objetivo) && medida.ruta === rutaActual ? medida.caja : null;
  const caja = cajaActual ?? cajaPrevia;
  const ultimo = numero === total;
  const hueco = caja && { top: caja.top - AIRE, left: caja.left - AIRE, width: caja.width + AIRE * 2, height: caja.height + AIRE * 2 };
  const posicion = tamTarjeta && ubicarTarjeta(cajaActual ? hueco : null, tamTarjeta, ventana, paso.lado);
  const visible = Boolean(listo && posicion && (!objetivo || cajaActual));

  // Buscar lo que se enmarca cuando la pantalla del paso ya cargó (los datos pueden tardar un poco).
  useEffect(() => {
    if (!enRuta || !paso.objetivo) return;
    const [principal, ...planB] = [].concat(paso.objetivo);
    const inicio = Date.now();
    let temporizador;
    const intentar = () => {
      const pasado = Date.now() - inicio;
      let elemento = primeroVisible(principal);
      if (!elemento && pasado >= ESPERA_PLAN_B) elemento = planB.map(primeroVisible).find(Boolean) ?? null;
      if (elemento || pasado >= ESPERA_MAXIMA) {
        if (elemento) llevarALaVista(elemento);
        setBusqueda({ pasoId: paso.id, objetivo: elemento });
      } else {
        temporizador = setTimeout(intentar, 100);
      }
    };
    temporizador = setTimeout(intentar, 0);
    return () => clearTimeout(temporizador);
  }, [paso, enRuta, intento]);

  // Seguirlo: si se hace scroll, cambia el tamaño de la ventana o el propio elemento, el marco se mueve con él.
  useEffect(() => {
    if (!objetivo) return;
    let cuadro = 0;
    const medir = () => {
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(() => {
        if (!objetivo.isConnected) setIntento((n) => n + 1);
        else setMedida({ objetivo, caja: objetivo.getBoundingClientRect(), ruta: window.location.pathname });
      });
    };
    medir();
    window.addEventListener("resize", medir);
    window.addEventListener("scroll", medir, true); // true: también el scroll de cajas internas
    const observador = new ResizeObserver(medir);
    observador.observe(objetivo);
    return () => {
      cancelAnimationFrame(cuadro);
      window.removeEventListener("resize", medir);
      window.removeEventListener("scroll", medir, true);
      observador.disconnect();
    };
  }, [objetivo]);

  useEffect(() => {
    const alCambiar = () => setVentana({ ancho: window.innerWidth, alto: window.innerHeight });
    window.addEventListener("resize", alCambiar);
    return () => window.removeEventListener("resize", alCambiar);
  }, []);

  // El tamaño de la tarjeta cambia con cada texto: se mide para ubicarla sin que se salga de la pantalla.
  useEffect(() => {
    const observador = new ResizeObserver(([entrada]) => setTamTarjeta({ ancho: entrada.target.offsetWidth, alto: entrada.target.offsetHeight }));
    observador.observe(tarjeta.current);
    return () => observador.disconnect();
  }, []);

  // En cada paso, el foco va al botón principal (Enter avanza). Recién cuando la tarjeta se ve: un botón invisible
  // (visibility: hidden, mientras se ubica la tarjeta) no puede recibir el foco.
  useEffect(() => {
    if (visible) botonPrincipal.current?.focus({ preventScroll: true });
  }, [visible, paso.id]);

  // Teclado: Escape omite, las flechas avanzan o retroceden y Tab no se escapa de la tarjeta.
  useEffect(() => {
    const alTeclado = (evento) => {
      if (evento.key === "Escape") {
        evento.preventDefault();
        onOmitir();
        return;
      }
      if (!listo) return;
      if (evento.key === "ArrowRight" && !ultimo) onSiguiente();
      else if (evento.key === "ArrowLeft" && numero > 1) onAnterior();
      else if (evento.key === "Tab") {
        const botones = [...tarjeta.current.querySelectorAll("button:not([disabled])")];
        const primero = botones[0];
        const final = botones.at(-1);
        const adentro = tarjeta.current.contains(document.activeElement);
        if (!adentro || (evento.shiftKey && document.activeElement === primero)) {
          evento.preventDefault();
          (evento.shiftKey ? final : primero).focus();
        } else if (!evento.shiftKey && document.activeElement === final) {
          evento.preventDefault();
          primero.focus();
        }
      }
    };
    document.addEventListener("keydown", alTeclado);
    return () => document.removeEventListener("keydown", alTeclado);
  }, [listo, numero, ultimo, onSiguiente, onAnterior, onOmitir]);

  const area = AREAS[paso.area];
  const titulo = textoDe(paso.titulo, { esEscritorio, nombre });
  const texto = textoDe(paso.texto, { esEscritorio, nombre });

  return createPortal(
    // onMouseDown: un clic en el velo no le saca el foco a la tarjeta (si no, Enter y Tab dejan de andar).
    <div className="fixed inset-0 z-50" onMouseDown={(evento) => !tarjeta.current?.contains(evento.target) && evento.preventDefault()}>
      {hueco ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed transition-[top,left,width,height] duration-300 ease-out motion-reduce:transition-none"
          style={{
            top: hueco.top,
            left: hueco.left,
            width: hueco.width,
            height: hueco.height,
            borderRadius: Math.min(16, hueco.height / 2),
            boxShadow: `0 0 0 3px var(--color-superficie), 0 0 0 6px var(--color-acento), 0 0 0 9999px ${VELO}`,
          }}
        />
      ) : (
        // Sin marco (bienvenida, o mientras carga la pantalla del paso): velo con desenfoque, como los diálogos.
        <div aria-hidden="true" className="fixed inset-0 backdrop-blur-sm" style={{ background: VELO }} />
      )}

      <div
        ref={tarjeta}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        aria-describedby={idTexto}
        className={`fixed w-[min(22rem,calc(100vw-1.5rem))] rounded-tarjeta bg-superficie p-4 text-texto shadow-2xl sm:p-5 ${visible ? "" : "invisible"}`}
        style={posicion ?? { top: 0, left: 0 }}
      >
        {/* key: con cada paso el contenido se vuelve a montar y aparece suave (animate-aparecer, globals.css) */}
        <div key={paso.id} className="flex animate-aparecer flex-col gap-3 motion-reduce:animate-none sm:gap-4">
          <div className="flex items-center justify-between gap-3">
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${area.clases}`}>{area.etiqueta}</span>
            <span className="text-xs font-semibold text-texto-suave tabular-nums">
              Paso {numero} de {total}
            </span>
          </div>
          <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-primario-suave">
            <div className="h-full rounded-full bg-rosa-barra" style={{ width: `${(numero / total) * 100}%` }} />
          </div>
          <div className="flex flex-col gap-1.5">
            <h2 id={idTitulo} className="text-lg leading-snug font-semibold text-balance">
              {titulo}
            </h2>
            <p id={idTexto} className="text-sm text-texto-suave">
              {texto}
            </p>
          </div>
          {paso.ilustracion && <Ilustracion tipo={paso.ilustracion} />}
          <div className="flex items-center gap-2 pt-1">
            {!ultimo && (
              <Boton variante="texto" onClick={onOmitir} className="mr-auto px-1">
                Omitir
              </Boton>
            )}
            {numero > 1 && (
              <Boton variante="secundario" onClick={onAnterior} className={ultimo ? "mr-auto" : ""}>
                Anterior
              </Boton>
            )}
            <Boton ref={botonPrincipal} onClick={onSiguiente}>
              {numero === 1 ? "Empezar" : ultimo ? "Terminar" : "Siguiente"}
            </Boton>
          </div>
        </div>
        {/* Para lectores de pantalla: al cambiar de paso se lee el nuevo (el primero ya lo lee el diálogo al abrirse) */}
        <p aria-live="polite" className="sr-only">
          {listo && numero > 1 ? `Paso ${numero} de ${total}. ${titulo}. ${texto}` : ""}
        </p>
      </div>
    </div>,
    document.body,
  );
}
