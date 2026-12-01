"use client";

import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Boton from "@/components/atomos/Boton";
import Casilla from "@/components/atomos/Casilla";
import Insignia from "@/components/atomos/Insignia";
import Interruptor from "@/components/atomos/Interruptor";
import CampoFormulario from "@/components/moleculas/CampoFormulario";
import { esquemaTarjetaEmprendimiento } from "@/features/emprendimientos/esquemas";
import { mostrarErrorEnFormulario } from "@/lib/erroresDeFormulario";
import { MAX_EMPRENDIMIENTOS } from "@/services/auth";

// Tarjeta-formulario de "Configuración inicial" (mapping desktop): para crear un emprendimiento en un lugar libre
// ("En configuración") o para editar uno que ya existe ("Editar datos").
// - numero: 1, 2 o 3 (el lugar) · textoGuardar: "Guardar 2.do emprendimiento", "Guardar cambios"…
// - emprendimiento: al editar, para arrancar con sus datos. Si ya tiene WhatsApp no se puede sacar (backend no
//   deja vaciarlo), así que el interruptor no aparece y el número es obligatorio.
// - onGuardar(datos): crea o guarda; si falla, el error se ve en la tarjeta.
export default function FormularioTarjetaEmprendimiento({ numero, idNombre, textoGuardar, emprendimiento = null, onGuardar, onCancelar }) {
  const whatsappFijo = Boolean(emprendimiento?.whatsapp);
  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(esquemaTarjetaEmprendimiento),
    mode: "onTouched",
    defaultValues: {
      nombre: emprendimiento?.nombre ?? "",
      modalidadesEntrega: emprendimiento?.modalidadesEntrega ?? [],
      conWhatsapp: emprendimiento ? whatsappFijo : true,
      whatsapp: emprendimiento?.whatsapp ?? "",
    },
  });
  const conWhatsapp = useWatch({ control, name: "conWhatsapp" });
  const id = (campo) => `${idNombre}-${campo}`;

  async function enviar(datos) {
    try {
      await onGuardar(datos);
    } catch (error) {
      // 400 de backend: cada mensaje en su campo (#166).
      mostrarErrorEnFormulario(error, setError, { name: "nombre", whatsapp: "whatsapp", deliveryModes: "modalidadesEntrega" });
    }
  }

  return (
    <form
      onSubmit={handleSubmit(enviar)}
      noValidate
      aria-label={emprendimiento ? `Editar ${emprendimiento.nombre}` : `Emprendimiento ${numero} de ${MAX_EMPRENDIMIENTOS}`}
      className="flex h-full flex-col gap-4 rounded-tarjeta border border-borde bg-superficie p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Insignia>
          Emprendimiento {numero} de {MAX_EMPRENDIMIENTOS}
        </Insignia>
        <Insignia tono="alerta" icono="reloj">
          {emprendimiento ? "Editando" : "En configuración"}
        </Insignia>
      </div>

      <CampoFormulario
        id={idNombre}
        etiqueta="Nombre del emprendimiento"
        placeholder="Ej.: Pastelería Ana"
        error={errors.nombre?.message}
        {...register("nombre")}
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">¿Cómo entregás los pedidos?</legend>
        {/* Una debajo de la otra: en la tarjeta (un tercio del ancho) lado a lado se cortaban en dos renglones */}
        <div className="grid gap-2">
          <Casilla etiqueta="Retiro en el local" value="retiro" {...register("modalidadesEntrega")} />
          <Casilla etiqueta="Envío a domicilio" value="envio" {...register("modalidadesEntrega")} />
        </div>
        {errors.modalidadesEntrega && <p className="text-xs text-error">{errors.modalidadesEntrega.message}</p>}
      </fieldset>

      {!whatsappFijo && (
        <div className="flex items-center gap-2">
          <Interruptor
            activo={conWhatsapp}
            onCambiar={(valor) => setValue("conWhatsapp", valor, { shouldValidate: true })}
            etiqueta="Habilitar pedidos por WhatsApp"
          />
          <span aria-hidden="true" className="text-sm">
            Habilitar pedidos por WhatsApp
          </span>
        </div>
      )}
      {conWhatsapp ? (
        <CampoFormulario
          id={id("whatsapp")}
          etiqueta="WhatsApp del emprendimiento"
          type="tel"
          inputMode="numeric"
          placeholder="Ej.: 11 4567 8901"
          ayuda="Vinculá un número propio para recibir los pedidos de este emprendimiento. Con código de área, sin 0 ni 15."
          error={errors.whatsapp?.message}
          {...register("whatsapp")}
        />
      ) : (
        <p className="text-sm text-texto-suave">Podés vincular un número más adelante, desde Configuración.</p>
      )}

      {errors.root && (
        <p role="alert" className="rounded-control bg-error-suave p-3 text-sm text-error-texto">
          {errors.root.message}
        </p>
      )}

      <div className="mt-auto flex flex-col gap-2 pt-2">
        <Boton type="submit" anchoCompleto disabled={isSubmitting}>
          {isSubmitting ? "Guardando…" : textoGuardar}
        </Boton>
        {onCancelar && (
          <Boton variante="secundario" anchoCompleto onClick={onCancelar} disabled={isSubmitting}>
            Cancelar
          </Boton>
        )}
      </div>
    </form>
  );
}
