"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Boton from "@/components/atomos/Boton";
import Icono from "@/components/atomos/Icono";
import CampoFormulario from "@/components/moleculas/CampoFormulario";
import { esquemaRegistro } from "@/features/auth/esquemas";
import { useSesion } from "@/features/auth/SesionContext";

// Paso 1 del alta: la cuenta. Paso 2: el emprendimiento, en /onboarding (MarcoAcceso lleva ahí solo
// cuando hay sesión y todavía no hay emprendimientos). Si Supabase pide confirmar el correo, no hay
// sesión todavía: se muestra el aviso y, al ingresar después de confirmar, se sigue con el paso 2.
export default function FormularioRegistro() {
  const { registrar } = useSesion();
  const [correoAConfirmar, setCorreoAConfirmar] = useState(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isValid, isSubmitting },
  } = useForm({
    resolver: zodResolver(esquemaRegistro),
    mode: "onTouched",
    defaultValues: { nombre: "", correo: "", contrasena: "", repetirContrasena: "" },
  });

  async function enviar(datos) {
    try {
      const { requiereConfirmacion } = await registrar(datos);
      if (requiereConfirmacion) setCorreoAConfirmar(datos.correo);
    } catch (error) {
      setError("root", { message: error.message });
    }
  }

  if (correoAConfirmar) {
    return (
      <div role="status" className="flex flex-col items-center gap-4 rounded-tarjeta border border-borde bg-superficie p-6 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-exito-suave text-exito-texto">
          <Icono nombre="mensaje" className="size-7" />
        </span>
        <h1 className="text-2xl font-bold">Revisá tu correo</h1>
        <p className="text-texto-suave">
          Te mandamos un link a <strong className="text-texto">{correoAConfirmar}</strong> para confirmar tu cuenta.
          El link te trae a la pantalla de ingreso: entrá con tu correo y contraseña y te pedimos los datos de tu
          emprendimiento.
        </p>
        <p className="text-xs text-texto-suave">¿No llegó? Mirá en spam o promociones.</p>
        <Link href="/acceso" className="font-medium underline underline-offset-4">
          Ir a ingresar
        </Link>
      </div>
    );
  }

  return (
    <>
      <form onSubmit={handleSubmit(enviar)} noValidate className="flex flex-col gap-4 rounded-tarjeta border border-borde bg-superficie p-6">
        <div className="mb-2 flex flex-col gap-2">
          <h1 className="text-3xl font-bold leading-tight">Creá tu cuenta</h1>
          <p className="text-texto-suave">Paso 1 de 2. En el siguiente paso te pedimos los datos de tu emprendimiento.</p>
        </div>

        <CampoFormulario id="cuenta-nombre" etiqueta="Tu nombre" autoComplete="name" error={errors.nombre?.message} {...register("nombre")} />
        <CampoFormulario
          id="cuenta-correo"
          etiqueta="Correo electrónico"
          type="email"
          autoComplete="email"
          placeholder="Ej.: nombre@email.com"
          error={errors.correo?.message}
          {...register("correo")}
        />
        <CampoFormulario
          id="cuenta-contrasena"
          etiqueta="Contraseña"
          type="password"
          autoComplete="new-password"
          ayuda="Al menos 8 caracteres."
          error={errors.contrasena?.message}
          {...register("contrasena", { deps: ["repetirContrasena"] })}
        />
        <CampoFormulario
          id="cuenta-repetir"
          etiqueta="Repetí la contraseña"
          type="password"
          autoComplete="new-password"
          error={errors.repetirContrasena?.message}
          {...register("repetirContrasena")}
        />

        {errors.root && (
          <p role="alert" className="rounded-control bg-error-suave p-3 text-sm text-error-texto">
            {errors.root.message}{" "}
            <Link href="/acceso" className="font-medium underline">
              Ir a ingresar
            </Link>
          </p>
        )}

        <Boton type="submit" anchoCompleto disabled={!isValid || isSubmitting}>
          {isSubmitting ? "Creando tu cuenta…" : "Crear cuenta y seguir"}
        </Boton>
      </form>

      <p className="text-center text-sm text-texto-suave">
        ¿Ya tenés cuenta?{" "}
        <Link href="/acceso" className="font-medium text-texto underline underline-offset-4">
          Ingresá
        </Link>
      </p>
    </>
  );
}
