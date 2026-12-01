"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import Boton from "@/components/atomos/Boton";
import Icono from "@/components/atomos/Icono";
import Marca from "@/components/atomos/Marca";
import { useSesion } from "@/features/auth/SesionContext";
import ConfiguracionInicial from "@/features/emprendimientos/ConfiguracionInicial";
import MarcoApp from "@/features/navegacion/MarcoApp";

// /onboarding. Con un emprendimiento abierto, "Configuración inicial" se ve adentro de la app, con la barra
// lateral (como en el diseño). Sin ninguno abierto (cuenta recién creada, o todavía no se eligió con cuál entrar)
// no hay barra que mostrar: va sola, con la marca y la salida.
export default function PantallaOnboarding() {
  const router = useRouter();
  const { sesion, emprendimientoActivo, salir } = useSesion();

  if (emprendimientoActivo) {
    return (
      <MarcoApp>
        <ConfiguracionInicial />
      </MarcoApp>
    );
  }

  async function cerrarSesion() {
    await salir();
    router.replace("/acceso");
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex items-center justify-between gap-3 px-4 pt-4 lg:px-8 lg:pt-6">
        <p>
          <Marca />
        </p>
        {sesion.emprendimientos.length > 0 ? (
          <Link
            href="/elegir-emprendimiento"
            className="flex min-h-tactil items-center gap-2 rounded-control px-2 text-sm text-texto-suave hover:text-texto"
          >
            <Icono nombre="flechaIzquierda" className="size-4" />
            Volver a mis emprendimientos
          </Link>
        ) : (
          <Boton variante="texto" onClick={cerrarSesion}>
            Cerrar sesión
          </Boton>
        )}
      </header>
      <ConfiguracionInicial />
    </div>
  );
}
