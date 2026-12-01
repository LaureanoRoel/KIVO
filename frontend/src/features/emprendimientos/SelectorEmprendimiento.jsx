"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Boton, { clasesBoton } from "@/components/atomos/Boton";
import Icono from "@/components/atomos/Icono";
import { useSesion } from "@/features/auth/SesionContext";
import ListaEmprendimientos from "@/features/emprendimientos/ListaEmprendimientos";
import { MAX_EMPRENDIMIENTOS } from "@/services/auth";

// Se muestra al ingresar, si la cuenta tiene más de un emprendimiento (docs/decisiones.md §4).
// Misma lista que la hoja del switch (#85); adentro de la app se cambia desde el nombre, arriba a la izquierda.
export default function SelectorEmprendimiento() {
  const router = useRouter();
  const { sesion, cambiarEmprendimiento, salir } = useSesion();
  const [eligiendo, setEligiendo] = useState(null);
  const [aviso, setAviso] = useState("");
  const lleno = sesion.emprendimientos.length >= MAX_EMPRENDIMIENTOS;

  async function elegir(id) {
    setEligiendo(id);
    try {
      await cambiarEmprendimiento(id);
      router.push("/dashboard");
    } catch (error) {
      setAviso(error.message);
      setEligiendo(null);
    }
  }

  async function cerrarSesion() {
    await salir();
    router.replace("/acceso");
  }

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-semibold uppercase tracking-wide text-texto-suave">Kivo</p>
        <h1 className="text-3xl font-bold leading-tight">¿Con qué emprendimiento querés ingresar?</h1>
        <p className="text-texto-suave">Podés cambiarlo cuando quieras desde el nombre, arriba a la izquierda.</p>
      </header>

      <ListaEmprendimientos
        emprendimientos={sesion.emprendimientos}
        activoId={sesion.emprendimientoActivoId}
        eligiendoId={eligiendo}
        onElegir={elegir}
        enTarjetas
        accion="Entrar"
      />

      {lleno ? (
        <Boton variante="secundario" disabled>
          <Icono nombre="mas" className="size-4" />
          Agregar nuevo emprendimiento
        </Boton>
      ) : (
        <Link href="/onboarding" className={clasesBoton({ variante: "secundario" })}>
          <Icono nombre="mas" className="size-4" />
          Agregar nuevo emprendimiento
        </Link>
      )}
      <p className="-mt-3 text-center text-xs text-texto-suave">
        {lleno
          ? `Ya tenés ${MAX_EMPRENDIMIENTOS} emprendimientos, que es el máximo por cuenta.`
          : `Podés tener hasta ${MAX_EMPRENDIMIENTOS} emprendimientos en tu cuenta.`}
      </p>

      {aviso && (
        <p role="status" className="rounded-control bg-primario-suave p-3 text-sm">
          {aviso}
        </p>
      )}

      <Boton variante="texto" onClick={cerrarSesion}>
        Cerrar sesión
      </Boton>
    </main>
  );
}
