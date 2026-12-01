"use client";

import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Boton from "@/components/atomos/Boton";
import CampoTexto from "@/components/atomos/CampoTexto";
import Dialogo from "@/components/organismos/Dialogo";
import { diferenciaDe, esquemaAjuste } from "@/features/catalogo/esquemas";
import { ajustarStock, MOTIVOS_AJUSTE } from "@/services/catalogo";
import { mostrarErrorEnFormulario } from "@/lib/erroresDeFormulario";

const PREGUNTA = { entrada: "¿Cuántas entraron?", salida: "¿Cuántas salieron?", ajuste: "¿Cuántas hay ahora?" };

// Con "ajuste" se arranca del stock actual (se corrige el número); con los demás, de 0 (se suma o se resta).
const valorInicial = (motivo, variante) => (MOTIVOS_AJUSTE[motivo].sentido === "ajuste" ? variante.stockDisponible : 0);

function FormularioAjuste({ emprendimientoId, producto, onCerrar, onAjustado }) {
  // Las variantes "a pedido" no llevan stock: no se ajustan.
  const variantes = producto.variantes.filter((v) => v.controlaStock !== false);
  const nombreDe = (variante) => (producto.tieneVariantes ? `${producto.nombre} · ${variante.nombreVariante}` : producto.nombre);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(esquemaAjuste(variantes)),
    defaultValues: { motivo: "reposicion", cantidades: variantes.map(() => 0) },
  });
  const [motivo, cantidades] = useWatch({ control, name: ["motivo", "cantidades"] });
  const { sentido, ayuda, etiqueta } = MOTIVOS_AJUSTE[motivo];

  const cambios = variantes.map((variante, indice) => {
    const valor = cantidades[indice];
    const diferencia = Number.isFinite(valor) ? diferenciaDe(motivo, valor, variante.stockDisponible) : 0;
    return { variante, diferencia, nuevo: variante.stockDisponible + diferencia };
  });
  const hayCambios = cambios.some((c) => c.diferencia !== 0);

  // Al cambiar de motivo, los contadores vuelven a su punto de partida.
  const alCambiarMotivo = (evento) =>
    variantes.forEach((v, indice) => setValue(`cantidades.${indice}`, valorInicial(evento.target.value, v)));

  const sumar = (indice, delta) =>
    setValue(`cantidades.${indice}`, Math.max(0, (Number.isFinite(cantidades[indice]) ? cantidades[indice] : 0) + delta), {
      shouldValidate: true,
    });

  // Un movimiento por variante que cambió. Si falla a mitad de camino, lo guardado queda y se avisa.
  async function guardar(datos) {
    const hechos = [];
    for (const [indice, variante] of variantes.entries()) {
      const diferencia = diferenciaDe(datos.motivo, datos.cantidades[indice], variante.stockDisponible);
      if (diferencia === 0) continue;
      try {
        const { stockDisponible } = await ajustarStock(emprendimientoId, variante.id, { cantidad: diferencia, motivo: datos.motivo });
        hechos.push(`${nombreDe(variante)}: ${variante.stockDisponible} → ${stockDisponible}`);
      } catch (error) {
        if (!hechos.length) {
          mostrarErrorEnFormulario(error, setError); // 400: el mensaje de backend arriba (#166)
          return;
        }
        onAjustado({ productoId: producto.id, tono: "error", mensaje: `Guardamos ${hechos.join(", ")}, pero no ${nombreDe(variante)}: ${error.message}` });
        return;
      }
    }
    onAjustado({ productoId: producto.id, tono: "exito", mensaje: `Listo. ${hechos.join(", ")} (${MOTIVOS_AJUSTE[datos.motivo].etiqueta.toLowerCase()}).` });
  }

  if (!variantes.length) {
    return (
      <>
        <p className="text-sm text-texto-suave">“{producto.nombre}” se hace a pedido, así que no lleva stock.</p>
        <Boton variante="secundario" onClick={onCerrar}>
          Cerrar
        </Boton>
      </>
    );
  }

  return (
    <form onSubmit={handleSubmit(guardar)} noValidate className="flex flex-col gap-5">
      <p className="-mt-2 text-sm text-texto-suave">{producto.nombre}</p>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">¿Qué pasó?</legend>
        <div className="flex flex-wrap gap-2">
          {Object.entries(MOTIVOS_AJUSTE).map(([valor, datos]) => (
            <label
              key={valor}
              className="flex h-12 cursor-pointer items-center rounded-control border border-borde px-4 text-sm font-semibold has-checked:border-primario has-checked:bg-primario has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-primario"
            >
              <input type="radio" value={valor} className="sr-only" {...register("motivo", { onChange: alCambiarMotivo })} />
              {datos.etiqueta}
            </label>
          ))}
        </div>
        <p className="text-sm text-texto-suave">{ayuda}</p>
      </fieldset>

      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">{PREGUNTA[sentido]}</p>
        <ul className="divide-y divide-borde">
          {cambios.map(({ variante, diferencia, nuevo }, indice) => {
            const error = errors.cantidades?.[indice]?.message;
            return (
              <li key={variante.id} className="flex flex-col gap-2 py-3">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-semibold">{producto.tieneVariantes ? variante.nombreVariante : "Stock"}</span>
                  <span className="text-texto-suave tabular-nums">
                    Hay {variante.stockDisponible}
                    {diferencia !== 0 && (
                      <>
                        {" → "}
                        <strong className="text-texto">{nuevo}</strong>
                      </>
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Boton variante="secundario" className="w-12 px-0" aria-label="Restar uno" onClick={() => sumar(indice, -1)}>
                    −
                  </Boton>
                  <label htmlFor={`ajuste-${variante.id}`} className="sr-only">
                    {PREGUNTA[sentido]} {nombreDe(variante)}
                  </label>
                  <CampoTexto
                    id={`ajuste-${variante.id}`}
                    type="number"
                    inputMode="numeric"
                    min="0"
                    step="1"
                    className="w-24 text-center tabular-nums"
                    conError={Boolean(error)}
                    {...register(`cantidades.${indice}`, { valueAsNumber: true })}
                  />
                  <Boton variante="secundario" className="w-12 px-0" aria-label="Sumar uno" onClick={() => sumar(indice, 1)}>
                    +
                  </Boton>
                </div>
                {error && <p className="text-xs text-error">{error}</p>}
              </li>
            );
          })}
        </ul>
      </div>

      {errors.root && (
        <p role="alert" className="rounded-control bg-error-suave p-3 text-sm text-error-texto">
          {errors.root.message}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Boton variante="secundario" onClick={onCerrar}>
          Cancelar
        </Boton>
        <Boton type="submit" disabled={!hayCambios || isSubmitting}>
          {isSubmitting ? "Guardando…" : `Guardar ${etiqueta.toLowerCase()}`}
        </Boton>
      </div>
    </form>
  );
}

// Ajuste de stock con motivo (#93, diseño de #90): contador [−] número [+] por variante, como pidió UX,
// más el motivo que exige el MVP. Cada cambio queda en el historial de movimientos con su tipo.
// producto = null: cerrado.
export default function DialogoAjusteStock({ emprendimientoId, producto, onCerrar, onAjustado }) {
  return (
    <Dialogo abierto={Boolean(producto)} onCerrar={onCerrar} titulo="Ajustar stock">
      {producto && (
        <FormularioAjuste key={producto.id} emprendimientoId={emprendimientoId} producto={producto} onCerrar={onCerrar} onAjustado={onAjustado} />
      )}
    </Dialogo>
  );
}
