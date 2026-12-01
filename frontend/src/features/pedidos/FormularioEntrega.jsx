"use client";

import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Boton from "@/components/atomos/Boton";
import CampoTexto from "@/components/atomos/CampoTexto";
import Icono from "@/components/atomos/Icono";
import CampoFormulario from "@/components/moleculas/CampoFormulario";
import { esquemaEntrega } from "@/features/pedidos/esquemas";
import { MODALIDADES } from "@/features/pedidos/presentacion";
import { aCampoFechaHora } from "@/lib/formato";
import { mostrarErrorEnFormulario } from "@/lib/erroresDeFormulario";

// Editar la entrega de un pedido ya cargado (#74, #118): modalidad, fecha prevista, dirección y observaciones.
// modalidades: las que ofrece el emprendimiento, más la que ya tenga el pedido (por si se sacó de la configuración).
export default function FormularioEntrega({ pedido, modalidades, onGuardar, onCancelar }) {
  const opciones = [...new Set([...modalidades, pedido.modalidadEntrega])].filter((m) => MODALIDADES[m]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useForm({
    resolver: zodResolver(esquemaEntrega),
    mode: "onTouched",
    defaultValues: {
      modalidadEntrega: pedido.modalidadEntrega ?? (opciones.length === 1 ? opciones[0] : undefined),
      fechaPrevista: pedido.fechaPrevista ? aCampoFechaHora(new Date(pedido.fechaPrevista)) : "",
      direccion: pedido.direccion ?? "",
      observaciones: pedido.observaciones ?? "",
    },
  });
  const modalidad = useWatch({ control, name: "modalidadEntrega" });

  async function enviar(datos) {
    try {
      await onGuardar({
        modalidadEntrega: datos.modalidadEntrega,
        fechaPrevista: new Date(datos.fechaPrevista).toISOString(),
        // Con retiro no hay dirección: se borra para que el pedido no la siga mostrando.
        direccion: datos.modalidadEntrega === "envio" ? datos.direccion : "",
        observaciones: datos.observaciones,
      });
    } catch (error) {
      // 400 de backend: cada mensaje en su campo (#166).
      mostrarErrorEnFormulario(error, setError, { deliveryMode: "modalidadEntrega", expectedDate: "fechaPrevista", address: "direccion", notes: "observaciones" });
    }
  }

  return (
    <form onSubmit={handleSubmit(enviar)} noValidate className="flex flex-col gap-4">
      <div role="radiogroup" aria-labelledby="entrega-modalidad" className="flex flex-col gap-2">
        <p id="entrega-modalidad" className="text-sm font-medium">
          ¿Cómo se entrega?
        </p>
        <div className="grid gap-2">
          {opciones.map((m) => (
            <label key={m} className="flex min-h-tactil cursor-pointer items-center gap-3 rounded-control border border-borde px-4 has-checked:border-primario">
              <input type="radio" value={m} className="size-5 accent-primario" {...register("modalidadEntrega")} />
              <Icono nombre={MODALIDADES[m].icono} className="size-4" />
              <span className="text-sm">{MODALIDADES[m].etiqueta}</span>
            </label>
          ))}
        </div>
        {errors.modalidadEntrega && <p className="text-xs text-error">{errors.modalidadEntrega.message}</p>}
      </div>

      <CampoFormulario id="entrega-fecha" etiqueta="Fecha y hora prevista" type="datetime-local" error={errors.fechaPrevista?.message} {...register("fechaPrevista")} />

      {modalidad === "envio" && (
        <CampoFormulario
          id="entrega-direccion"
          etiqueta="Dirección de entrega"
          placeholder="Calle, número, piso y localidad"
          ayuda="Si todavía no la tenés, dejala vacía: el pedido va a quedar con “Información faltante”."
          autoComplete="street-address"
          error={errors.direccion?.message}
          {...register("direccion")}
        />
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="entrega-observaciones" className="text-sm font-medium">
          Observaciones <span className="font-normal text-texto-suave">(opcional)</span>
        </label>
        <CampoTexto id="entrega-observaciones" multilinea rows={2} conError={Boolean(errors.observaciones)} {...register("observaciones")} />
        {errors.observaciones && <p className="text-xs text-error">{errors.observaciones.message}</p>}
      </div>

      {errors.root && (
        <p role="alert" className="rounded-control bg-error-suave p-3 text-sm text-error-texto">
          {errors.root.message}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Boton variante="secundario" onClick={onCancelar}>
          Cancelar
        </Boton>
        <Boton type="submit" disabled={!isDirty || isSubmitting}>
          {isSubmitting ? "Guardando…" : "Guardar"}
        </Boton>
      </div>
    </form>
  );
}
