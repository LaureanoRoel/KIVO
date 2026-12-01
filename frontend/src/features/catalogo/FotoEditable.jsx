"use client";

import { useEffect, useRef, useState } from "react";
import FotoProducto from "@/components/atomos/FotoProducto";
import Icono from "@/components/atomos/Icono";
import DialogoConfirmar from "@/components/organismos/DialogoConfirmar";
import { prepararFoto, TIPOS_FOTO } from "@/features/catalogo/foto";

// Sin ícono y en un renglón: en "Consultar" la foto mide 128 px y el texto tiene que entrar igual.
const opcion =
  "flex h-10 w-full max-w-40 items-center justify-center rounded-control bg-superficie px-2 text-xs font-semibold whitespace-nowrap text-texto hover:bg-fondo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

// Foto del producto que se carga, se cambia o se quita ahí mismo (nuevo diseño: la foto es lo principal del
// catálogo y la pone el emprendedor). Sin foto: la caja vacía con "Cargar imagen". Con foto: tocarla muestra
// "Cambiar imagen" y "Quitar imagen" (quitar pide confirmación). Las reglas son las de siempre (fila 7):
// JPG, PNG o WebP de hasta 5 MB; una más pesada se achica sola.
// onCambiar(archivo | null) guarda y devuelve una promesa; si falla, el error se muestra debajo de la foto.
// className: el tamaño y la proporción de la caja (como FotoProducto). atenuada: producto inactivo.
export default function FotoEditable({ producto, onCambiar, className = "", sizes, atenuada = false }) {
  const entrada = useRef(null);
  const contenedor = useRef(null);
  const [menu, setMenu] = useState(false);
  const [estado, setEstado] = useState({ subiendo: false, error: "", aviso: "" });
  const [confirmarQuitar, setConfirmarQuitar] = useState(false);

  // El menú se cierra al tocar afuera o con Escape.
  useEffect(() => {
    if (!menu) return;
    const afuera = (evento) => !contenedor.current?.contains(evento.target) && setMenu(false);
    const teclado = (evento) => evento.key === "Escape" && setMenu(false);
    document.addEventListener("pointerdown", afuera);
    document.addEventListener("keydown", teclado);
    return () => {
      document.removeEventListener("pointerdown", afuera);
      document.removeEventListener("keydown", teclado);
    };
  }, [menu]);

  async function guardar(preparar) {
    setMenu(false);
    setEstado({ subiendo: true, error: "", aviso: "" });
    try {
      const { archivo, aviso } = await preparar();
      await onCambiar(archivo);
      setEstado({ subiendo: false, error: "", aviso });
    } catch (error) {
      setEstado({ subiendo: false, error: error.message || "No pudimos guardar la foto. Probá de nuevo.", aviso: "" });
    }
  }

  function alElegir(evento) {
    const elegida = evento.target.files?.[0];
    evento.target.value = ""; // permite volver a elegir la misma
    if (elegida) guardar(() => prepararFoto(elegida));
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div ref={contenedor} className={`relative ${className}`}>
        {producto.imagen ? (
          <button
            type="button"
            onClick={() => setMenu((valor) => !valor)}
            aria-expanded={menu}
            aria-label={`Foto de ${producto.nombre}: cambiarla o quitarla`}
            disabled={estado.subiendo}
            className="block size-full rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario"
          >
            <FotoProducto imagen={producto.imagen} sizes={sizes} className={`size-full ${atenuada ? "opacity-60" : ""}`} />
            <span aria-hidden="true" className="absolute right-2 bottom-2 flex size-8 items-center justify-center rounded-full bg-superficie/90 text-texto shadow">
              <Icono nombre="camara" className="size-4" />
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => entrada.current?.click()}
            disabled={estado.subiendo}
            className="flex size-full flex-col items-center justify-center gap-1.5 rounded-control border-2 border-dashed border-borde bg-fondo px-2 text-center text-texto-suave hover:border-primario hover:text-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario"
          >
            <Icono nombre="imagen" className="size-7" />
            <span className="text-xs font-semibold">Cargar imagen</span>
            <span className="sr-only"> de {producto.nombre}</span>
          </button>
        )}

        {menu && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-control bg-primario/70 p-3">
            <button type="button" onClick={() => entrada.current?.click()} className={opcion}>
              Cambiar imagen
            </button>
            <button
              type="button"
              onClick={() => {
                setMenu(false);
                setConfirmarQuitar(true);
              }}
              className={opcion}
            >
              Quitar imagen
            </button>
          </div>
        )}

        {estado.subiendo && (
          <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-control bg-superficie/80 text-xs font-semibold">
            <span className="size-6 animate-spin rounded-full border-2 border-borde border-t-primario" aria-hidden="true" />
            Guardando la foto…
          </div>
        )}

        <input ref={entrada} type="file" accept={TIPOS_FOTO} tabIndex={-1} aria-hidden="true" className="sr-only" onChange={alElegir} />
      </div>

      {estado.error && (
        <p role="alert" className="text-xs text-error-texto">
          {estado.error}
        </p>
      )}
      {estado.aviso && <p className="text-xs text-texto-suave">{estado.aviso}</p>}

      <DialogoConfirmar
        abierto={confirmarQuitar}
        titulo={`¿Quitamos la foto de “${producto.nombre}”?`}
        textoConfirmar="Sí, quitar la foto"
        variante="peligro"
        onCerrar={() => setConfirmarQuitar(false)}
        onConfirmar={() => {
          setConfirmarQuitar(false);
          guardar(async () => ({ archivo: null, aviso: "" }));
        }}
      >
        <p>Vas a poder cargar otra cuando quieras.</p>
      </DialogoConfirmar>
    </div>
  );
}
