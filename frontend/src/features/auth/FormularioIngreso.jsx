"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Boton from "@/components/atomos/Boton";
import CampoFormulario from "@/components/moleculas/CampoFormulario";
import { esquemaIngreso } from "@/features/auth/esquemas";
import { useSesion } from "@/features/auth/SesionContext";
import { USAR_MOCKS } from "@/services/auth";
import { MINUTOS_SIN_ACTIVIDAD } from "@/services/inactividad";

// Login con correo + contraseña (docs/decisiones.md §8). Validación en tiempo real:
// cada campo se valida al salir de él (onTouched) y después mientras se escribe.
export default function FormularioIngreso() {
  const { ingresar, ingresarDemo, motivoCierre, vueltaDelCorreo } = useSesion();
  const [aviso, setAviso] = useState("");
  const [entrandoDemo, setEntrandoDemo] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isValid, isSubmitting },
  } = useForm({
    resolver: zodResolver(esquemaIngreso),
    mode: "onTouched",
    defaultValues: { correo: "", contrasena: "" },
  });

  // Al tener sesión, MarcoAcceso redirige solo.
  async function enviar(datos) {
    try {
      await ingresar(datos);
    } catch (error) {
      setError("root", { message: error.message });
    }
  }

  async function entrarDemo() {
    setEntrandoDemo(true);
    try {
      await ingresarDemo();
    } catch {
      setAviso("No pudimos abrir la demo. Probá de nuevo en unos segundos.");
      setEntrandoDemo(false);
    }
  }

  const ocupado = isSubmitting || entrandoDemo;

  return (
    <>
      <div className="flex flex-col gap-6 rounded-tarjeta border border-borde bg-superficie p-6">
        {vueltaDelCorreo === "confirmado" && (
          <p role="status" className="rounded-control bg-exito-suave p-3 text-sm text-exito-texto">
            ¡Listo! Confirmaste tu correo. Ingresá con tu correo y contraseña para crear tu emprendimiento.
          </p>
        )}
        {vueltaDelCorreo === "vencido" && (
          <p role="status" className="rounded-control bg-alerta-suave p-3 text-sm text-alerta-texto">
            Ese link ya no sirve: venció o ya se usó. Probá ingresar; si tu correo ya estaba confirmado, vas a entrar sin
            problema.
          </p>
        )}
        {motivoCierre === "vencida" && (
          <p role="status" className="rounded-control bg-alerta-suave p-3 text-sm text-alerta-texto">
            Tu sesión venció por seguridad. Ingresá de nuevo para seguir donde estabas.
          </p>
        )}
        {/* Lila: el color de los avisos con información (no es un error de nadie) */}
        {motivoCierre === "inactividad" && (
          <p role="status" className="rounded-control bg-lila-suave p-3 text-sm text-texto">
            Cerramos tu sesión porque pasaron {MINUTOS_SIN_ACTIVIDAD} minutos sin actividad. Es para cuidar tus datos:
            ingresá de nuevo para seguir.
          </p>
        )}
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold leading-tight">Ingresá a tu cuenta</h1>
          <p className="text-texto-suave">Usá tu correo y tu contraseña para continuar.</p>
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
          <CampoFormulario
            id="contrasena"
            etiqueta="Contraseña"
            type="password"
            autoComplete="current-password"
            error={errors.contrasena?.message}
            {...register("contrasena")}
          />
          <Link
            href="/recuperar"
            className="-mt-2 flex min-h-tactil w-fit items-center self-end text-sm text-texto-suave underline underline-offset-4 hover:text-texto"
          >
            ¿Olvidaste tu contraseña?
          </Link>

          {errors.root && (
            <p role="alert" className="rounded-control bg-error-suave p-3 text-sm text-error-texto">
              {errors.root.message}
            </p>
          )}

          <Boton type="submit" anchoCompleto disabled={!isValid || ocupado}>
            {isSubmitting ? "Ingresando…" : "Ingresar"}
          </Boton>
        </form>

        <div className="flex items-center gap-3 text-sm text-texto-suave" aria-hidden="true">
          <span className="h-px flex-1 bg-borde" />o<span className="h-px flex-1 bg-borde" />
        </div>

        <div className="flex flex-col gap-3">
          <Boton
            variante="secundario"
            anchoCompleto
            onClick={() => setAviso("El ingreso con Google va a estar disponible muy pronto.")}
          >
            <span className="font-bold" aria-hidden="true">
              G
            </span>
            Continuá con Google
          </Boton>
          {/* La cuenta demo existe solo con datos de prueba (services/config.js) */}
          {USAR_MOCKS && (
            <Boton variante="secundario" anchoCompleto onClick={entrarDemo} disabled={ocupado}>
              {entrandoDemo ? "Abriendo la demo…" : "Ingresar como UsuarioDEMO"}
            </Boton>
          )}
        </div>

        {aviso && (
          <p role="status" className="rounded-control bg-primario-suave p-3 text-sm">
            {aviso}
          </p>
        )}

        <p className="text-xs text-texto-suave">
          Al continuar, aceptás los términos y condiciones y la política de privacidad.
        </p>
      </div>

      <p className="text-center text-sm text-texto-suave">
        ¿Es tu primera vez?{" "}
        <Link href="/registro" className="font-medium text-texto underline underline-offset-4">
          Creá tu cuenta
        </Link>
      </p>
    </>
  );
}
