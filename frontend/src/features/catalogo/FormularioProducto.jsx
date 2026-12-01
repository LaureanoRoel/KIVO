"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Boton, { clasesBoton } from "@/components/atomos/Boton";
import Casilla from "@/components/atomos/Casilla";
import Icono from "@/components/atomos/Icono";
import CampoTexto from "@/components/atomos/CampoTexto";
import MiniaturaProducto from "@/components/atomos/MiniaturaProducto";
import CampoFormulario from "@/components/moleculas/CampoFormulario";
import { esquemaProducto, varianteVacia } from "@/features/catalogo/esquemas";
import { errorDeImagen, IMAGEN_PRODUCTO, VARIANTE_UNICA } from "@/services/catalogo";
import { pluralizar } from "@/lib/formato";
import { achicarFoto, leerComoDataUrl } from "@/lib/imagenes";
import { mostrarErrorEnFormulario } from "@/lib/erroresDeFormulario";

const AYUDA_ALARMA =
  "Cuando el stock llegue a este número te avisamos en Inicio y en Notificaciones para que repongas. Con 0, solo te avisamos cuando se agote.";
const AYUDA_FOTO = "JPG, PNG o WebP de hasta 5 MB. Sin foto mostramos un ícono.";

// imagenUrl: la foto guardada (null si no tiene o se quitó). imagenArchivo: la foto nueva elegida, que se sube
// recién al guardar. Van en el formulario para que "Guardar cambios" se habilite al cambiar solo la foto.
function valoresIniciales(producto) {
  if (!producto) return { nombre: "", descripcion: "", imagenUrl: null, imagenArchivo: null, tieneVariantes: false, variantes: [varianteVacia()] };
  return {
    nombre: producto.nombre,
    descripcion: producto.descripcion ?? "",
    imagenUrl: producto.imagen ?? null,
    imagenArchivo: null,
    tieneVariantes: producto.tieneVariantes,
    variantes: producto.variantes.map(({ id, nombreVariante, precio, stockDisponible, stockMinimo }) => ({
      id,
      nombreVariante: nombreVariante === VARIANTE_UNICA ? "" : nombreVariante,
      precio,
      stockDisponible,
      stockMinimo,
    })),
  };
}

// Alta y edición de producto (#37, #38). Campos de #33; con variantes, el stock total es la suma
// y no se edita (#34); las variantes van en una sección secundaria (#35).
export default function FormularioProducto({ producto, onGuardar }) {
  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    formState: { errors, isValid, isSubmitting, isDirty },
  } = useForm({
    resolver: zodResolver(esquemaProducto),
    mode: "onTouched",
    defaultValues: valoresIniciales(producto),
  });
  const { fields, append, remove } = useFieldArray({ control, name: "variantes", keyName: "clave" });
  const selectorFoto = useRef(null);
  const [vistaPrevia, setVistaPrevia] = useState(null); // la foto nueva, como data URL, antes de guardar
  const [avisoFoto, setAvisoFoto] = useState("");
  // Error al elegir la foto (tipo o peso). No es un error del formulario: con setError, React Hook Form dejaría
  // "Guardar" deshabilitado aunque después se elija una foto buena. El 400 de backend sí va a errors.imagen.
  const [errorFoto, setErrorFoto] = useState("");
  const [preparandoFoto, setPreparandoFoto] = useState(false);

  // useWatch: "mirar" campos para redibujar cuando cambian (sin useState propio).
  const tieneVariantes = useWatch({ control, name: "tieneVariantes" });
  const variantes = useWatch({ control, name: "variantes" });
  const [imagenUrl, imagenArchivo] = useWatch({ control, name: ["imagenUrl", "imagenArchivo"] });
  const stockTotal = variantes.reduce((suma, v) => suma + (Number.isFinite(v.stockDisponible) ? v.stockDisponible : 0), 0);
  const foto = vistaPrevia ?? imagenUrl;
  const mensajeFoto = errorFoto || errors.imagen?.message;

  // Elegir foto: se revisa enseguida (tipo y peso, las reglas del bucket) y se muestra. Una de más de 5 MB se
  // achica sola, para no rechazar la foto recién sacada con el celular. Se sube recién al guardar.
  async function alElegirFoto(evento) {
    const elegida = evento.target.files?.[0];
    evento.target.value = ""; // permite volver a elegir la misma
    if (!elegida) return;
    setAvisoFoto("");
    setErrorFoto("");
    if (!IMAGEN_PRODUCTO.tipos.includes(elegida.type)) {
      setErrorFoto("Usá una foto JPG, PNG o WebP.");
      return;
    }
    setPreparandoFoto(true);
    try {
      let archivo = elegida;
      if (archivo.size > IMAGEN_PRODUCTO.pesoMaximo) {
        archivo = await achicarFoto(archivo);
        setAvisoFoto("La foto pesaba más de 5 MB: la achicamos para subirla.");
      }
      const problema = errorDeImagen(archivo);
      if (problema) {
        setAvisoFoto("");
        setErrorFoto(problema);
        return;
      }
      setVistaPrevia(await leerComoDataUrl(archivo));
      clearErrors("imagen");
      // shouldValidate: vuelve a calcular si se puede guardar (por ejemplo, después de un 400 de backend).
      setValue("imagenArchivo", archivo, { shouldDirty: true, shouldValidate: true });
    } catch {
      setAvisoFoto("");
      setErrorFoto("No pudimos leer esa foto. Probá con otra.");
    } finally {
      setPreparandoFoto(false);
    }
  }

  function quitarFoto() {
    setVistaPrevia(null);
    setAvisoFoto("");
    setErrorFoto("");
    clearErrors("imagen");
    setValue("imagenArchivo", null, { shouldDirty: true, shouldValidate: true });
    setValue("imagenUrl", null, { shouldDirty: true, shouldValidate: true });
  }

  async function enviar({ imagenUrl: guardada, imagenArchivo: nueva, ...datos }) {
    // Para el servicio: { archivo } si hay foto nueva, null si se quitó la que tenía, undefined si no se tocó.
    const imagen = nueva ? { archivo: nueva } : producto?.imagen && !guardada ? null : undefined;
    try {
      await onGuardar({ ...datos, imagen });
    } catch (error) {
      // 400 de backend: nombre, descripción y foto en su campo; lo de las variantes va arriba (#166).
      mostrarErrorEnFormulario(error, setError, { name: "nombre", description: "descripcion", imageUrl: "imagen" });
    }
  }

  const numero = { valueAsNumber: true };
  const errorDe = (indice, campo) => errors.variantes?.[indice]?.[campo]?.message;
  const esEdicion = Boolean(producto);

  // Fragmento con dos hijos de la grilla de 12 (docs/ux-ui/grilla.md):
  // el formulario (bloque principal, 8 columnas) y el panel de resumen y acciones (contextual, 4).
  // Los botones del panel quedan fuera del <form>: se conectan con el atributo form="formulario-producto".
  return (
    <>
      <form id="formulario-producto" onSubmit={handleSubmit(enviar)} noValidate className="flex flex-col gap-4 lg:col-span-8 lg:gap-6">
        {/* 1. Datos básicos */}
        <section className="flex flex-col gap-4 rounded-tarjeta border border-borde bg-superficie p-6">
          <h2 className="text-lg font-semibold">Datos del producto</h2>
          <CampoFormulario id="nombre" etiqueta="Nombre" placeholder="Ej.: Remera básica" error={errors.nombre?.message} {...register("nombre")} />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="descripcion" className="text-sm font-medium">
              Descripción <span className="font-normal text-texto-suave">(opcional)</span>
            </label>
            <CampoTexto id="descripcion" multilinea rows={3} conError={Boolean(errors.descripcion)} {...register("descripcion")} />
            {errors.descripcion && <p className="text-xs text-error">{errors.descripcion.message}</p>}
          </div>
          {/* Foto (opcional, contrato fila 7), con vista previa; mismo patrón que el logo en Configuración */}
          <div className="flex items-center gap-4">
            <MiniaturaProducto imagen={foto} tamano="grande" alt={foto ? "Vista previa de la foto del producto" : ""} />
            <div className="flex min-w-0 flex-col gap-2">
              <span className="text-sm font-medium">
                Foto <span className="font-normal text-texto-suave">(opcional)</span>
              </span>
              <div className="flex flex-wrap gap-2">
                <Boton variante="secundario" disabled={preparandoFoto || isSubmitting} onClick={() => selectorFoto.current?.click()}>
                  {preparandoFoto ? "Preparando la foto…" : foto ? "Cambiar foto" : "Subir foto"}
                </Boton>
                {foto && !preparandoFoto && (
                  <Boton variante="texto" disabled={isSubmitting} onClick={quitarFoto}>
                    Quitar
                  </Boton>
                )}
              </div>
              <input
                ref={selectorFoto}
                type="file"
                accept={IMAGEN_PRODUCTO.tipos.join(",")}
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={alElegirFoto}
              />
              <p role={mensajeFoto ? "alert" : undefined} className={`text-xs ${mensajeFoto ? "text-error" : "text-texto-suave"}`}>
                {mensajeFoto || avisoFoto || AYUDA_FOTO}
                {!mensajeFoto && imagenArchivo && " Se sube al guardar."}
              </p>
            </div>
          </div>
        </section>

        {/* 2. Precio y stock: solo para productos sin variantes */}
        {!tieneVariantes && (
          <section className="flex flex-col gap-4 rounded-tarjeta border border-borde bg-superficie p-6">
            <h2 className="text-lg font-semibold">Precio y stock</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <CampoFormulario
                id="precio"
                etiqueta="Precio"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                placeholder="Ej.: 12000"
                error={errorDe(0, "precio")}
                {...register("variantes.0.precio", numero)}
              />
              <CampoFormulario
                id="stock"
                etiqueta={esEdicion ? "Stock disponible" : "Stock inicial"}
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                ayuda="Las unidades que tenés hoy."
                error={errorDe(0, "stockDisponible")}
                {...register("variantes.0.stockDisponible", numero)}
              />
            </div>
            <div className="rounded-control bg-alerta-suave/60 p-4">
              <CampoFormulario
                id="minimo"
                etiqueta="Avisarme cuando queden (stock mínimo)"
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                ayuda={AYUDA_ALARMA}
                error={errorDe(0, "stockMinimo")}
                {...register("variantes.0.stockMinimo", numero)}
              />
            </div>
          </section>
        )}

        {/* 3. Variantes (secundario, #35) */}
        <section className="flex flex-col gap-4 rounded-tarjeta border border-borde bg-superficie p-6">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-semibold">Variantes</h2>
            <p className="text-sm text-texto-suave">
              Para talles, colores, sabores o tamaños. Cada variante tiene su propio precio, stock y aviso.
            </p>
          </div>
          {/* Con más de una variante no se puede volver a "sin variantes": se reemplaza el checkbox por un
              aviso (un checkbox con `disabled` haría que React Hook Form lo envíe vacío). */}
          {tieneVariantes && fields.length > 1 ? (
            <p className="flex min-h-tactil items-center gap-3 rounded-control border border-primario bg-superficie px-4 text-sm">
              <Icono nombre="check" />
              Tiene variantes. Para quitarlas, dejá una sola.
            </p>
          ) : (
            <Casilla
              etiqueta="Este producto tiene variantes"
              {...register("tieneVariantes", {
                onChange: (evento) => {
                  // Al pasar a variantes, la primera fila necesita un nombre propio.
                  if (evento.target.checked) setValue("variantes.0.nombreVariante", "");
                },
              })}
            />
          )}

          {tieneVariantes && (
            <>
              <p className="rounded-control bg-fondo px-4 py-3 text-sm">
                <span className="font-semibold">Stock total: {stockTotal}</span>{" "}
                <span className="text-texto-suave">(suma de {pluralizar(fields.length, "variante")}, se calcula solo)</span>
              </p>

              <ul className="flex flex-col gap-3">
                {fields.map((campo, indice) => (
                  <li key={campo.clave} className="flex flex-col gap-3 rounded-control border border-borde p-4">
                    <div className="flex items-start gap-3">
                      <div className="flex-1">
                        <CampoFormulario
                          id={`variante-${indice}-nombre`}
                          etiqueta={`Variante ${indice + 1}`}
                          placeholder="Ej.: Talle M, Rojo, 500 g"
                          error={errorDe(indice, "nombreVariante")}
                          {...register(`variantes.${indice}.nombreVariante`)}
                        />
                      </div>
                      {fields.length > 1 && (
                        <button
                          type="button"
                          onClick={() => remove(indice)}
                          aria-label={`Quitar variante ${indice + 1}`}
                          className="mt-6 flex size-tactil items-center justify-center rounded-control text-texto-suave hover:bg-fondo hover:text-error focus-visible:outline-2 focus-visible:outline-primario"
                        >
                          <Icono nombre="mas" className="size-5 rotate-45" />
                        </button>
                      )}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <CampoFormulario
                        id={`variante-${indice}-precio`}
                        etiqueta="Precio"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="0.01"
                        error={errorDe(indice, "precio")}
                        {...register(`variantes.${indice}.precio`, numero)}
                      />
                      <CampoFormulario
                        id={`variante-${indice}-stock`}
                        etiqueta="Stock"
                        type="number"
                        inputMode="numeric"
                        min="0"
                        step="1"
                        error={errorDe(indice, "stockDisponible")}
                        {...register(`variantes.${indice}.stockDisponible`, numero)}
                      />
                      <CampoFormulario
                        id={`variante-${indice}-minimo`}
                        etiqueta="Avisarme con"
                        type="number"
                        inputMode="numeric"
                        min="0"
                        step="1"
                        error={errorDe(indice, "stockMinimo")}
                        {...register(`variantes.${indice}.stockMinimo`, numero)}
                      />
                    </div>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-texto-suave">“Avisarme con” es el stock mínimo de cada variante. {AYUDA_ALARMA}</p>
              <Boton variante="secundario" onClick={() => append(varianteVacia())}>
                <Icono nombre="mas" className="size-4" />
                Agregar variante
              </Boton>
            </>
          )}
        </section>

        {errors.root && (
          <p role="alert" className="rounded-control bg-error-suave p-3 text-sm text-error-texto">
            {errors.root.message}
          </p>
        )}

      </form>

      {/* Panel contextual: fijo arriba a la derecha en desktop, pegado abajo en mobile (sobre la barra inferior).
          self-start: si no, el ítem de la grilla se estira a todo el alto y "sticky" no tiene efecto. */}
      <aside className="sticky bottom-20 z-10 lg:top-8 lg:bottom-auto lg:col-span-4 lg:self-start">
        <div className="flex flex-col gap-4 rounded-tarjeta border border-borde bg-superficie p-4 shadow-lg lg:p-6 lg:shadow-none">
          <div className="hidden flex-col gap-2 lg:flex">
            <h2 className="text-lg font-semibold">Resumen</h2>
            <dl className="flex flex-col gap-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-texto-suave">Stock total</dt>
                <dd className="font-semibold">{pluralizar(stockTotal, "unidad", "unidades")}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-texto-suave">Variantes</dt>
                <dd className="font-semibold">{tieneVariantes ? fields.length : "Sin variantes"}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-texto-suave">Aviso de reposición</dt>
                <dd className="text-right font-semibold">
                  {tieneVariantes
                    ? "Uno por variante"
                    : Number.isFinite(variantes[0]?.stockMinimo)
                      ? `Con ${variantes[0].stockMinimo} o menos`
                      : "—"}
                </dd>
              </div>
            </dl>
          </div>
          <div className="flex flex-col-reverse gap-3 sm:flex-row lg:flex-col-reverse">
            <Link href="/catalogo" className={`${clasesBoton({ variante: "secundario" })} sm:flex-1 lg:flex-none`}>
              Cancelar
            </Link>
            <Boton
              type="submit"
              form="formulario-producto"
              className="sm:flex-1 lg:flex-none"
              disabled={!isValid || isSubmitting || (esEdicion && !isDirty)}
            >
              {isSubmitting ? "Guardando…" : esEdicion ? "Guardar cambios" : "Guardar producto"}
            </Boton>
          </div>
        </div>
      </aside>
    </>
  );
}