"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import Avatar from "@/components/atomos/Avatar";
import Boton, { clasesBoton } from "@/components/atomos/Boton";
import Icono from "@/components/atomos/Icono";
import ContenedorPagina from "@/components/organismos/ContenedorPagina";
import { useSesion } from "@/features/auth/SesionContext";
import FormularioConfiguracion from "@/features/configuracion/FormularioConfiguracion";
import { useRecorrido } from "@/features/recorrido/RecorridoContext";

// Perfil / Configuración (#22). Bloque principal (8): datos del emprendimiento activo, editables.
// Bloque contextual (4): la cuenta y el cambio de emprendimiento.
// Arriba, "Ayuda" vuelve a abrir el recorrido guiado en el celular y la tablet (en escritorio está en la barra lateral),
// y abajo de todo va "Acerca de nosotros" (también está en la barra lateral).
export default function Perfil() {
  const router = useRouter();
  const { sesion, emprendimientoActivo, salir } = useSesion();
  const { iniciar: verRecorrido } = useRecorrido();

  async function cerrarSesion() {
    await salir();
    router.replace("/acceso");
  }

  return (
    <ContenedorPagina>
      <header className="flex items-start justify-between gap-4 lg:col-span-12">
        <div>
          <h1 className="text-titulo">Perfil</h1>
          <p className="text-texto-suave">Los datos de tu emprendimiento y tu cuenta.</p>
        </div>
        <Boton variante="secundario" onClick={verRecorrido} data-recorrido="ayuda" className="shrink-0 lg:hidden">
          <Icono nombre="ayuda" className="size-4" />
          Ayuda
          <span className="sr-only">: ver el recorrido por la app</span>
        </Boton>
      </header>

      {/* key: al cambiar de emprendimiento, el formulario arranca con los datos del nuevo */}
      <FormularioConfiguracion key={emprendimientoActivo.id} />

      <aside className="flex flex-col gap-4 lg:col-span-4 lg:gap-6 lg:self-start">
        <section className="flex flex-col gap-4 rounded-tarjeta border border-borde bg-superficie p-6">
          <h2 className="text-lg font-semibold">Emprendimiento activo</h2>
          <div className="flex items-center gap-3">
            <Avatar nombre={emprendimientoActivo.nombre} imagen={emprendimientoActivo.logoUrl} />
            <span className="font-medium">{emprendimientoActivo.nombre}</span>
          </div>
          <Link href="/elegir-emprendimiento" className={clasesBoton({ variante: "secundario" })}>
            <Icono nombre="cambiar" className="size-4" />
            Cambiar de emprendimiento
          </Link>
        </section>

        <section className="flex flex-col gap-3 rounded-tarjeta border border-borde bg-superficie p-6">
          <h2 className="text-lg font-semibold">Tu cuenta</h2>
          <p>
            {sesion.usuario.nombre}
            {/* break-all: un correo largo no tiene espacios donde cortar y en la columna angosta (1024 px) se salía */}
            <span className="block text-sm break-all text-texto-suave">{sesion.usuario.correo}</span>
          </p>
          <Boton variante="secundario" onClick={cerrarSesion}>
            <Icono nombre="salir" className="size-4" />
            Cerrar sesión
          </Boton>
        </section>

        {/* En el celular y la tablet no está la barra lateral: "Acerca de nosotros" se ofrece acá */}
        <section className="flex flex-col gap-3 rounded-tarjeta border border-borde bg-superficie p-6 lg:hidden">
          <h2 className="text-lg font-semibold">Acerca de nosotros</h2>
          <p className="text-sm text-texto-suave">Conocé al equipo que hizo Kivo.</p>
          <Link href="/nosotros" className={clasesBoton({ variante: "secundario" })}>
            <Icono nombre="equipo" className="size-4" />
            Ver el equipo
          </Link>
        </section>
      </aside>
    </ContenedorPagina>
  );
}
