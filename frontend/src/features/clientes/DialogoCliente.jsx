"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Boton from "@/components/atomos/Boton";
import CampoFormulario from "@/components/moleculas/CampoFormulario";
import Dialogo from "@/components/organismos/Dialogo";
import { esquemaCliente } from "@/features/clientes/esquemas";
import { mostrarErrorEnFormulario } from "@/lib/erroresDeFormulario";

// Nuevo diseño de "Agregar cliente". Email e Instagram se suman cuando backend los guarde (#208); mientras tanto,
// el contacto es el WhatsApp, que backend pide siempre (#51).
function FormularioCliente({ cliente, onGuardar, onCancelar }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(esquemaCliente),
    mode: "onTouched",
    defaultValues: {
      nombre: cliente?.nombre ?? "",
      telefono: cliente?.telefono ?? "",
      direccion: cliente?.direccion ?? "",
      notas: cliente?.notas ?? "",
    },
  });

  async function enviar(datos) {
    try {
      await onGuardar(datos);
    } catch (error) {
      // WhatsApp de otro cliente (409 de backend): el aviso va en el campo, que es lo que hay que cambiar.
      if (error.name === "ClienteDuplicado") setError("telefono", { message: error.message });
      // 400 de backend: cada mensaje en su campo (#166).
      else mostrarErrorEnFormulario(error, setError, { name: "nombre", phoneNumber: "telefono", address: "direccion", notes: "notas" });
    }
  }

  return (
    <form onSubmit={handleSubmit(enviar)} noValidate className="flex flex-col gap-4">
      <CampoFormulario
        id="cliente-ficha-nombre"
        etiqueta="Nombre del cliente"
        autoComplete="off"
        placeholder="Nombre y apellido"
        error={errors.nombre?.message}
        {...register("nombre")}
      />
      <CampoFormulario
        id="cliente-ficha-telefono"
        etiqueta="Teléfono / WhatsApp"
        type="tel"
        inputMode="tel"
        autoComplete="off"
        placeholder="Código de país + número"
        ayuda="Con código de país y de área, para poder escribirle."
        error={errors.telefono?.message}
        {...register("telefono")}
      />
      <CampoFormulario
        id="cliente-ficha-direccion"
        etiqueta="Dirección de entrega (opcional)"
        autoComplete="off"
        placeholder="Calle, altura, ciudad o referencia"
        error={errors.direccion?.message}
        {...register("direccion")}
      />
      <CampoFormulario
        id="cliente-ficha-notas"
        etiqueta="Observaciones básicas (opcional)"
        multilinea
        rows={3}
        placeholder="Preferencias de entrega u otros detalles…"
        error={errors.notas?.message}
        {...register("notas")}
      />
      {errors.root && (
        <p role="alert" className="rounded-control bg-error-suave p-3 text-sm text-error-texto">
          {errors.root.message}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-[auto_1fr]">
        <Boton variante="secundario" onClick={onCancelar} disabled={isSubmitting}>
          Cancelar
        </Boton>
        {/* Deshabilitado mientras guarda: un segundo toque no manda el mismo cliente dos veces (#183) */}
        <Boton type="submit" variante={cliente ? "primario" : "acento"} disabled={isSubmitting}>
          {isSubmitting ? "Guardando…" : cliente ? "Guardar cambios" : "Agregar cliente"}
        </Boton>
      </div>
      {!cliente && <p className="text-xs text-texto-suave">El nombre y el WhatsApp son necesarios.</p>}
    </form>
  );
}

// Alta o edición de un cliente (POST o PATCH /api/clients). cliente: null = nuevo.
// El formulario se arma de nuevo cada vez que se abre (key), así no quedan datos del cliente anterior.
export default function DialogoCliente({ abierto, cliente, onGuardar, onCerrar }) {
  return (
    <Dialogo
      abierto={abierto}
      onCerrar={onCerrar}
      titulo={cliente ? `Editar a ${cliente.nombre}` : "Agregar cliente"}
      descripcion={cliente ? undefined : "Guardá sus datos para próximos pedidos."}
    >
      {abierto && <FormularioCliente key={cliente?.id ?? "nuevo"} cliente={cliente} onGuardar={onGuardar} onCancelar={onCerrar} />}
    </Dialogo>
  );
}
