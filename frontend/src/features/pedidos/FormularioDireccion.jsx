"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Boton from "@/components/atomos/Boton";
import CampoFormulario from "@/components/moleculas/CampoFormulario";

const esquema = z.object({
  direccion: z
    .string()
    .trim()
    .min(5, { error: "Este dato es obligatorio para realizar la entrega." }) // texto de #6
    .max(160, { error: "Usá hasta 160 caracteres." }),
});

// Completar la dirección que le falta a un pedido con envío (#72): "Actualizar y preparar".
export default function FormularioDireccion({ onGuardar }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isValid, isSubmitting },
  } = useForm({ resolver: zodResolver(esquema), mode: "onTouched", defaultValues: { direccion: "" } });

  async function enviar({ direccion }) {
    try {
      await onGuardar(direccion);
    } catch (error) {
      // 400 de backend: el mensaje de la dirección, en vez de "Datos inválidos" (#166).
      setError("direccion", { message: error?.detalle?.address?.[0] ?? error.message });
    }
  }

  return (
    <form onSubmit={handleSubmit(enviar)} noValidate className="flex flex-col gap-3">
      <CampoFormulario
        id="direccion-entrega"
        etiqueta="Dirección de entrega"
        ayuda="Ingresá calle, número, piso y localidad."
        autoComplete="street-address"
        error={errors.direccion?.message}
        {...register("direccion")}
      />
      <Boton type="submit" anchoCompleto disabled={!isValid || isSubmitting}>
        {isSubmitting ? "Guardando…" : "Actualizar y preparar"}
      </Boton>
    </form>
  );
}
