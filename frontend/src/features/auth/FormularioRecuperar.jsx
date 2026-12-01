"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Boton from "@/components/atomos/Boton";
import CampoFormulario from "@/components/moleculas/CampoFormulario";
import { esquemaRecuperar } from "@/features/auth/esquemas";
import { pedirRecuperacion, USAR_MOCKS } from "@/services/auth";

// "¿Olvidaste tu contraseña?", paso 1: se pide el correo y Supabase manda un link a /restablecer.
// La respuesta es la misma exista o no la cuenta, para no revelar qué correos están registrados.
export default function FormularioRecuperar() {
  const [enviadoA, setEnviadoA] = useState(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isValid, isSubmitting },
  } = useForm({ resolver: zodResolver(esquemaRecuperar), mode: "onTouched", defaultValues: { correo: "" } });

  async function enviar({ correo }) {
    try {
      await pedirRecuperacion(correo);
      setEnviadoA(correo);
    } catch (error) {
      setError("root", { message: error.message });
    }
  }

  if (enviadoA) {
    return (
      <div className="flex flex-col gap-4 rounded-tarjeta border border-borde bg-superficie p-6">
        <h1 className="text-2xl font-bold">Revisá tu correo</h1>
        <p className="text-texto-suave">
          Si hay una cuenta con <strong className="text-texto">{enviadoA}</strong>, te mandamos un link para crear una contraseña nueva.
        </p>
        <p className="text-xs text-texto-suave">Si no llega en unos minutos, mirá en spam o promociones.</p>
        {USAR_MOCKS && <p className="text-xs text-texto-suave">En el modo de prueba no se mandan mails.</p>}
        <Link href="/acceso" className="font-medium underline underline-offset-4">
          Volver a ingresar
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col gap-6 rounded-tarjeta border border-borde bg-superficie p-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold leading-tight">Recuperá tu contraseña</h1>
          <p className="text-texto-suave">Escribí el correo de tu cuenta y te mandamos un link para crear una nueva.</p>
        </div>

        <form onSubmit={handleSubmit(enviar)} className="flex flex-col gap-4" noValidate>
          <CampoFormulario
            id="correo"
            etiqueta="Correo electrónico"
            type="email"
            autoComplete="email"
            placeholder="Ej.: nombre@email.com"
            error={errors.correo?.message}
            {...register("correo")}
          />
          {errors.root && (
            <p role="alert" className="rounded-control bg-error-suave p-3 text-sm text-error-texto">
              {errors.root.message}
            </p>
          )}
          <Boton type="submit" anchoCompleto disabled={!isValid || isSubmitting}>
            {isSubmitting ? "Enviando…" : "Mandarme el link"}
          </Boton>
        </form>
      </div>

      <p className="text-center text-sm text-texto-suave">
        ¿Te acordaste?{" "}
        <Link href="/acceso" className="font-medium text-texto underline underline-offset-4">
          Volver a ingresar
        </Link>
      </p>
    </>
  );
}
