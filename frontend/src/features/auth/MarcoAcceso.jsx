"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Marca from "@/components/atomos/Marca";
import { useSesion } from "@/features/auth/SesionContext";

// Estructura de /acceso y /registro (diseño #19): marca y propuesta de valor primero
// (a la izquierda en desktop, Z-Pattern) y el formulario después.
// Cuando hay sesión (al cargar o recién ingresado/registrado) manda adentro de la app, salvo con
// sinRedireccion (pantalla de contraseña nueva: se llega desde el mail aunque haya una sesión abierta).
export default function MarcoAcceso({ children, sinRedireccion = false }) {
  const router = useRouter();
  const { cargando, sesion } = useSesion();

  useEffect(() => {
    if (sinRedireccion || cargando || !sesion) return;
    // Cuenta nueva (o recién confirmada) sin emprendimiento → paso 2: crearlo.
    if (sesion.emprendimientos.length === 0) router.replace("/onboarding");
    else router.replace(sesion.emprendimientoActivoId ? "/dashboard" : "/elegir-emprendimiento");
  }, [sinRedireccion, cargando, sesion, router]);

  return (
    <div className="flex min-h-screen flex-col px-4 py-4 lg:px-12 lg:py-8">
      <header className="hidden items-center justify-between lg:flex">
        <Marca tamano="chico" />
        <span className="text-sm text-texto-suave">Pedidos · Catálogo · Stock</span>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 content-center gap-8 py-4 lg:grid-cols-12 lg:items-center lg:gap-12 lg:py-12">
        <section className="flex flex-col gap-3 lg:col-span-7 lg:gap-5">
          <p>
            <Marca tamano="grande" />
          </p>
          <h2 className="text-xl font-semibold leading-snug lg:text-4xl">
            Todo lo que necesitás, <br className="hidden lg:block" />
            en un solo lugar.
          </h2>
          <p className="max-w-md text-texto-suave lg:text-lg">
            Organizá tus pedidos, tu catálogo y tu stock. Ingresá a tu cuenta para empezar.
          </p>
        </section>

        <section className="flex flex-col gap-4 lg:col-span-5">{children}</section>
      </main>

      <footer className="hidden border-t border-borde pt-4 text-sm text-texto-suave lg:flex lg:justify-between">
        <span>© 2026 Kivo. Todos los derechos reservados.</span>
        <span className="flex gap-6">
          <span>Términos y condiciones</span>
          <span>Privacidad</span>
        </span>
      </footer>
    </div>
  );
}
