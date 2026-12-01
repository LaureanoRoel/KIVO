"use client";

import { useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Avatar from "@/components/atomos/Avatar";
import Boton from "@/components/atomos/Boton";
import CampoTexto from "@/components/atomos/CampoTexto";
import Casilla from "@/components/atomos/Casilla";
import CampoFormulario from "@/components/moleculas/CampoFormulario";
import { useSesion } from "@/features/auth/SesionContext";
import { esquemaConfiguracion, LOGO_MAXIMO_KB, LOGO_TIPOS } from "@/features/configuracion/esquemas";
import { mostrarErrorEnFormulario } from "@/lib/erroresDeFormulario";

const valoresDe = (e) => ({
  nombre: e.nombre,
  whatsapp: e.whatsapp,
  modalidadesEntrega: e.modalidadesEntrega,
  textoSaludo: e.textoSaludo ?? "",
  logoUrl: e.logoUrl ?? null,
});

// Configuración del emprendimiento activo (#17, #22). Una sola vista, como el onboarding (#19).
export default function FormularioConfiguracion() {
  const { emprendimientoActivo, actualizarEmprendimiento } = useSesion();
  const [aviso, setAviso] = useState("");
  const selectorArchivo = useRef(null);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    reset,
    formState: { errors, isValid, isDirty, isSubmitting },
  } = useForm({
    resolver: zodResolver(esquemaConfiguracion),
    mode: "onTouched",
    defaultValues: valoresDe(emprendimientoActivo),
  });
  const [nombre, logoUrl] = useWatch({ control, name: ["nombre", "logoUrl"] });

  // Lee la imagen elegida como data URL (texto) para previsualizarla y guardarla.
  function alElegirLogo(evento) {
    const archivo = evento.target.files?.[0];
    evento.target.value = ""; // permite volver a elegir el mismo archivo
    if (!archivo) return;
    if (!LOGO_TIPOS.includes(archivo.type)) {
      setError("logoUrl", { message: "Usá una imagen JPG, PNG o WEBP." });
      return;
    }
    if (archivo.size > LOGO_MAXIMO_KB * 1024) {
      setError("logoUrl", { message: `La imagen pesa mucho. Probá con una de hasta ${LOGO_MAXIMO_KB} KB.` });
      return;
    }
    const lector = new FileReader();
    lector.onload = () => {
      clearErrors("logoUrl");
      setValue("logoUrl", lector.result, { shouldDirty: true });
    };
    lector.readAsDataURL(archivo);
  }

  async function enviar(datos) {
    setAviso("");
    try {
      const { aviso: pendiente } = await actualizarEmprendimiento(emprendimientoActivo.id, datos);
      // Lo guardado pasa a ser el nuevo "sin cambios". Si el logo no se pudo guardar, vuelve el que estaba.
      reset(pendiente ? { ...datos, logoUrl: emprendimientoActivo.logoUrl ?? null } : datos);
      setAviso(pendiente ? `Guardamos el resto de los cambios. ${pendiente}` : "¡Listo! Guardamos los datos de tu emprendimiento.");
    } catch (error) {
      // 400 de backend: cada mensaje en su campo (#166).
      mostrarErrorEnFormulario(error, setError, { name: "nombre", whatsapp: "whatsapp", deliveryModes: "modalidadesEntrega", greetingMessage: "textoSaludo" });
    }
  }

  return (
    <form
      onSubmit={handleSubmit(enviar)}
      noValidate
      data-recorrido="configuracion"
      className="flex flex-col gap-6 rounded-tarjeta border border-borde bg-superficie p-6 lg:col-span-8"
    >
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">Tu emprendimiento</h2>
        <p className="text-sm text-texto-suave">Estos datos los ven tus clientes y se usan para los pedidos.</p>
      </div>

      {/* Logo (opcional) con previsualización; sin logo, iniciales (#17) */}
      <div className="flex items-center gap-4">
        <Avatar nombre={nombre || emprendimientoActivo.nombre} imagen={logoUrl} tamano="grande" />
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">
            Logo <span className="font-normal text-texto-suave">(opcional)</span>
          </span>
          <div className="flex flex-wrap gap-2">
            <Boton variante="secundario" onClick={() => selectorArchivo.current?.click()}>
              {logoUrl ? "Cambiar logo" : "Subir logo"}
            </Boton>
            {logoUrl && (
              <Boton variante="texto" onClick={() => setValue("logoUrl", null, { shouldDirty: true })}>
                Quitar
              </Boton>
            )}
          </div>
          <input ref={selectorArchivo} type="file" accept={LOGO_TIPOS.join(",")} className="sr-only" tabIndex={-1} onChange={alElegirLogo} />
          <p className={`text-xs ${errors.logoUrl ? "text-error" : "text-texto-suave"}`}>
            {errors.logoUrl?.message ?? `JPG, PNG o WEBP de hasta ${LOGO_MAXIMO_KB} KB. Sin logo mostramos tus iniciales.`}
          </p>
        </div>
      </div>

      <CampoFormulario
        id="conf-nombre"
        etiqueta="Nombre del emprendimiento"
        ayuda="Es el nombre que van a ver tus clientes."
        error={errors.nombre?.message}
        {...register("nombre")}
      />
      <CampoFormulario
        id="conf-whatsapp"
        etiqueta="WhatsApp de operaciones"
        type="tel"
        inputMode="numeric"
        ayuda="Con código de área, sin 0 ni 15. Por acá te van a llegar los pedidos."
        error={errors.whatsapp?.message}
        {...register("whatsapp")}
      />

      <div role="group" aria-labelledby="conf-modalidades" className="flex flex-col gap-2">
        <p id="conf-modalidades" className="text-sm font-medium">
          ¿Cómo entregás tus pedidos?
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <Casilla etiqueta="Retiro en el local" value="retiro" {...register("modalidadesEntrega")} />
          <Casilla etiqueta="Envío a domicilio" value="envio" {...register("modalidadesEntrega")} />
        </div>
        {errors.modalidadesEntrega && <p className="text-xs text-error">{errors.modalidadesEntrega.message}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="conf-saludo" className="text-sm font-medium">
          Texto de saludo <span className="font-normal text-texto-suave">(opcional)</span>
        </label>
        <CampoTexto
          id="conf-saludo"
          multilinea
          rows={3}
          placeholder="Ej.: ¡Hola! Gracias por tu pedido 😊"
          conError={Boolean(errors.textoSaludo)}
          {...register("textoSaludo")}
        />
        <p className={`text-xs ${errors.textoSaludo ? "text-error" : "text-texto-suave"}`}>
          {errors.textoSaludo?.message ?? "Acompaña los mensajes de tus pedidos por WhatsApp."}
        </p>
      </div>

      {errors.root && (
        <p role="alert" className="rounded-control bg-error-suave p-3 text-sm text-error-texto">
          {errors.root.message}
        </p>
      )}
      {aviso && !isDirty && (
        <p role="status" className="rounded-control bg-exito-suave p-3 text-sm text-exito-texto">
          {aviso}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Boton variante="secundario" disabled={!isDirty || isSubmitting} onClick={() => reset()}>
          Descartar cambios
        </Boton>
        <Boton type="submit" disabled={!isDirty || !isValid || isSubmitting}>
          {isSubmitting ? "Guardando…" : "Guardar cambios"}
        </Boton>
      </div>
    </form>
  );
}
