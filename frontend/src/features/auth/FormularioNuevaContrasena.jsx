"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Boton, { clasesBoton } from "@/components/atomos/Boton";
import CampoFormulario from "@/components/moleculas/CampoFormulario";
import { esquemaNuevaContrasena } from "@/features/auth/esquemas";
import { leerLinkDeRecuperacion, restablecerContrasena } from "@/services/auth";

// El link del mail se lee una sola vez (además limpia la URL, para que el token no quede a la vista).
// useSyncExternalStore lo lee solo en el navegador: en el servidor no hay URL con token, y así el primer
// dibujo del servidor y el del navegador coinciden.
let linkLeido;
const leerUnaVez = () => {
  if (linkLeido === undefined) linkLeido = leerLinkDeRecuperacion() ?? null;
  return linkLeido;
};
const sinSuscripcion = () => () => {};

// "¿Olvidaste tu contraseña?", paso 2: la persona vuelve del mail y crea la contraseña nueva.
export default function FormularioNuevaContrasena() {
  const link = useSyncExternalStore(sinSuscripcion, leerUnaVez, () => undefined);
  const [lista, setLista] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isValid, isSubmitting },
  } = useForm({ resolver: zodResolver(esquemaNuevaContrasena), mode: "onTouched", defaultValues: { contrasena: "", repetirContrasena: "" } });

  async function enviar({ contrasena }) {
    try {
      await restablecerContrasena(link.tokens, contrasena);
      setLista(true);
    } catch (error) {
      setError("root", { message: error.message });
    }
  }

  const tarjeta = "flex flex-col gap-4 rounded-tarjeta border border-borde bg-superficie p-6";

  if (link === undefined) return <p className="text-texto-suave">Revisando el link…</p>;

  if (lista) {
    return (
      <div className={tarjeta}>
        <h1 className="text-2xl font-bold">¡Listo! Cambiaste tu contraseña</h1>
        <p className="text-texto-suave">Ya podés ingresar con tu correo y la contraseña nueva.</p>
        <Link href="/acceso" className={clasesBoton({ anchoCompleto: true })}>
          Ingresar
        </Link>
      </div>
    );
  }

  if (!link?.tokens) {
    return (
      <div className={tarjeta}>
        <h1 className="text-2xl font-bold">Este link no sirve</h1>
        <p className="text-texto-suave">
          {link?.vencido
            ? "Venció o ya se usó. Pedí uno nuevo y abrilo desde el último mail que te llegue."
            : "Para crear una contraseña nueva, abrí el link que te mandamos por mail."}
        </p>
        <Link href="/recuperar" className={clasesBoton({ anchoCompleto: true })}>
          Pedir un link nuevo
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 rounded-tarjeta border border-borde bg-superficie p-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold leading-tight">Creá tu contraseña nueva</h1>
        <p className="text-texto-suave">Usá al menos 8 caracteres.</p>
      </div>
      <form onSubmit={handleSubmit(enviar)} className="flex flex-col gap-4" noValidate>
        <CampoFormulario
          id="contrasena"
          etiqueta="Contraseña nueva"
          type="password"
          autoComplete="new-password"
          error={errors.contrasena?.message}
          {...register("contrasena")}
        />
        <CampoFormulario
          id="repetir-contrasena"
          etiqueta="Repetí la contraseña"
          type="password"
          autoComplete="new-password"
          error={errors.repetirContrasena?.message}
          {...register("repetirContrasena")}
        />
        {errors.root && (
          <p role="alert" className="rounded-control bg-error-suave p-3 text-sm text-error-texto">
            {errors.root.message}
          </p>
        )}
        <Boton type="submit" anchoCompleto disabled={!isValid || isSubmitting}>
          {isSubmitting ? "Guardando…" : "Guardar contraseña"}
        </Boton>
      </form>
    </div>
  );
}
