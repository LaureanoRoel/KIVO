"use client";

import { useEffect, useRef, useState } from "react";
import Icono from "@/components/atomos/Icono";
import { ajustarStock, TOPES } from "@/services/catalogo";

const ESPERA_MS = 800;
const MAXIMO = TOPES.unidades; // tope de backend (docs/contratos.md, sección 3)

// Contador del UI Kit (#90, #125: "Stock · 40 px"): cambia el stock sin salir del catálogo.
// Los toques se juntan y, cuando se deja de tocar, se guarda UN movimiento: reposición si se sumó y ajuste si se
// restó. Para otro motivo (pérdida, producción, devolución) está el botón ⇅, que abre el ajuste con motivo
// (solo si se pasa onMasOpciones: en el Inicio, #132, el contador va sin ese botón).
// El padre le pone key con el stock: si el stock cambia desde afuera, el contador arranca de nuevo.
export default function ControlStockRapido({ emprendimientoId, nombre, variante, onGuardado, onError, onMasOpciones }) {
  const [texto, setTexto] = useState(String(variante.stockDisponible)); // lo que se ve en el campo
  const [guardando, setGuardando] = useState(false);
  const temporizador = useRef(null);
  const pendiente = useRef(null); // número que espera a guardarse (null: nada pendiente)
  const valor = Number(texto);

  // Si se sale de la pantalla con un cambio sin guardar, se guarda igual al salir (antes se perdía sin avisar).
  // guardar usa el stock de este montaje: cuando el stock cambia, el padre le cambia la key y el contador se
  // vuelve a montar, así que no hace falta repetir el efecto.
  useEffect(
    () => () => {
      clearTimeout(temporizador.current);
      if (pendiente.current !== null) guardar(pendiente.current);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ver arriba: un solo efecto por montaje
    [],
  );

  async function guardar(nuevo) {
    const diferencia = nuevo - variante.stockDisponible;
    if (diferencia === 0) return;
    setGuardando(true);
    try {
      await ajustarStock(emprendimientoId, variante.id, { cantidad: diferencia, motivo: diferencia > 0 ? "reposicion" : "ajuste" });
      onGuardado(`${nombre}: ${variante.stockDisponible} → ${nuevo} (${diferencia > 0 ? "reposición" : "ajuste"}).`);
    } catch (error) {
      setTexto(String(variante.stockDisponible));
      onError(error.message);
    } finally {
      setGuardando(false);
    }
  }

  function cambiar(nuevo) {
    if (!Number.isInteger(nuevo) || nuevo < 0 || nuevo > MAXIMO) return;
    setTexto(String(nuevo));
    clearTimeout(temporizador.current);
    pendiente.current = nuevo;
    temporizador.current = setTimeout(() => {
      pendiente.current = null;
      guardar(nuevo);
    }, ESPERA_MS);
  }

  const boton =
    "flex h-full w-10 items-center justify-center text-texto hover:bg-fondo focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primario disabled:opacity-40";

  return (
    <div className="flex items-center gap-1">
      <div aria-busy={guardando} className={`flex h-10 items-center overflow-hidden rounded-control border border-borde bg-superficie ${guardando ? "opacity-60" : ""}`}>
        <button type="button" aria-label={`Restar uno al stock de ${nombre}`} disabled={!(valor > 0)} onClick={() => cambiar(valor - 1)} className={boton}>
          <Icono nombre="menos" className="size-4" />
        </button>
        <label htmlFor={`stock-${variante.id}`} className="sr-only">
          Stock de {nombre}
        </label>
        {/* [appearance:textfield] y la variante [&::-webkit-…] (valores arbitrarios de Tailwind) esconden las
            flechitas que el navegador agrega a los campos numéricos: acá ya están los botones − y +. */}
        <input
          id={`stock-${variante.id}`}
          type="number"
          inputMode="numeric"
          min="0"
          step="1"
          value={texto}
          onChange={(evento) => {
            setTexto(evento.target.value);
            if (evento.target.value !== "") cambiar(Number(evento.target.value));
          }}
          onBlur={() => texto === "" && setTexto(String(variante.stockDisponible))}
          className="h-full w-12 border-x border-borde bg-transparent text-center text-sm tabular-nums [appearance:textfield] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primario [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <button type="button" aria-label={`Sumar uno al stock de ${nombre}`} disabled={!(valor < MAXIMO)} onClick={() => cambiar(valor + 1)} className={boton}>
          <Icono nombre="mas" className="size-4" />
        </button>
      </div>
      {onMasOpciones && (
        <button
          type="button"
          onClick={onMasOpciones}
          aria-label={`Ajustar el stock de ${nombre} con motivo`}
          title="Ajustar con motivo"
          className="flex size-10 items-center justify-center rounded-control text-texto-suave hover:bg-fondo hover:text-texto focus-visible:outline-2 focus-visible:outline-primario"
        >
          <Icono nombre="cambiar" className="size-5" />
        </button>
      )}
    </div>
  );
}
