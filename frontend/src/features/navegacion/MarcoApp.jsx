"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Icono from "@/components/atomos/Icono";
import Marca from "@/components/atomos/Marca";
import BarraInferior from "@/components/organismos/BarraInferior";
import BarraLateral from "@/components/organismos/BarraLateral";
import BotonFlotante from "@/components/organismos/BotonFlotante";
import { useSesion } from "@/features/auth/SesionContext";
import BotonEmprendimiento from "@/features/emprendimientos/BotonEmprendimiento";
import MenuCuenta from "@/features/emprendimientos/MenuCuenta";
import { useNoLeidos } from "@/features/navegacion/useNoLeidos";
import { useRecibidos } from "@/features/navegacion/useRecibidos";
import CampanaNotificaciones from "@/features/notificaciones/CampanaNotificaciones";
import { useRecorrido } from "@/features/recorrido/RecorridoContext";

// Navegación definida en #20 (docs/pantallas-y-rutas.md).
const NAV_MOBILE = [
  { href: "/dashboard", etiqueta: "Inicio", icono: "inicio" },
  { href: "/pedidos", etiqueta: "Pedidos", icono: "pedidos" },
  { href: "/catalogo", etiqueta: "Catálogo", icono: "catalogo" },
  { href: "/configuracion", etiqueta: "Ajustes", icono: "configuracion" }, // nombre del UI Kit (#125, #132)
];

// Menú de los diseños de Yamila (2026-11-23), bajo "Mi espacio de ventas". Reportes pasa a llamarse
// Estadísticas (la ruta sigue siendo /reportes) y se suma Calendario. Íconos del nuevo diseño del Asistente IA.
const NAV_DESKTOP = [
  { href: "/dashboard", etiqueta: "Inicio", icono: "cuadros" },
  { href: "/pedidos", etiqueta: "Pedidos", icono: "libro" },
  { href: "/catalogo", etiqueta: "Mi catálogo", icono: "formas" },
  { href: "/clientes", etiqueta: "Clientes", icono: "usuarioCirculo" },
  { href: "/calendario", etiqueta: "Calendario", icono: "calendarioPuntos" },
  // En mobile no está en la barra (4 destinos, #152): se llega tocando las ventas del Inicio.
  { href: "/reportes", etiqueta: "Estadísticas", icono: "grafico" },
];

// "Conectá con tus clientes" (nuevo diseño). El Asistente IA usa POST /api/assistant (#216); WhatsApp abre la
// Bandeja (/api/inbox, rama de backend de la bandeja), con el número de charlas sin leer.
const NAV_CONECTAR = [
  { href: "/asistente", etiqueta: "Asistente IA", icono: "charla", insignia: "Nuevo" },
  { href: "/bandeja", etiqueta: "WhatsApp", icono: "burbuja" },
];

const NAV_DESKTOP_INFERIOR = [{ href: "/configuracion", etiqueta: "Configuración", icono: "configuracion" }];

// Estructura de todas las pantallas con sesión: cabecera + barra inferior + FAB en mobile; en desktop, barra
// lateral con la marca y el menú, y arriba a la derecha la campana y el perfil del emprendimiento (MenuCuenta).
export default function MarcoApp({ children }) {
  const rutaActual = usePathname();
  const router = useRouter();
  const { emprendimientoActivo, salir } = useSesion();
  // Recorrido guiado: mientras está abierto, la app queda inerte (no se puede tocar ni enfocar con Tab) y solo se usa
  // su tarjeta. "Ayuda" lo vuelve a abrir.
  const { activo: recorridoActivo, iniciar: verRecorrido } = useRecorrido();
  // En los formularios (nuevo pedido, crear o editar un producto) el FAB tapaba el botón de guardar del pie fijo, y en
  // el Asistente IA y la Bandeja de WhatsApp, la caja para escribir.
  const conBotonFlotante =
    rutaActual !== "/pedidos/nuevo" && !rutaActual.startsWith("/catalogo/") && rutaActual !== "/asistente" && rutaActual !== "/bandeja";
  // Contador de "Pedidos" en la barra lateral: los Recibidos, que son los nuevos que falta confirmar.
  const recibidos = useRecibidos(emprendimientoActivo.id, rutaActual);
  // Contador de "WhatsApp": las charlas con mensajes sin leer.
  const noLeidas = useNoLeidos(emprendimientoActivo.id, rutaActual);
  const enBandeja = rutaActual.startsWith("/bandeja");
  // recorrido: el nombre con el que lo enmarca el recorrido guiado (data-recorrido, ver features/recorrido/pasos.js).
  const grupos = [
    {
      titulo: "Mi espacio de ventas",
      recorrido: "menu",
      items: NAV_DESKTOP.map((item) =>
        item.href === "/pedidos" ? { ...item, contador: recibidos, ayudaContador: recibidos === 1 ? "recibido por confirmar" : "recibidos por confirmar" } : item,
      ),
    },
    {
      titulo: "Conectá con tus clientes",
      recorrido: "conectar",
      items: NAV_CONECTAR.map((item) =>
        item.href === "/bandeja" ? { ...item, contador: noLeidas, ayudaContador: noLeidas === 1 ? "charla sin leer" : "charlas sin leer" } : item,
      ),
    },
  ];
  // Abajo de todo, "Acerca de nosotros": quiénes hicimos Kivo. En el celular se llega desde Ajustes (Perfil).
  const inferiores = [
    ...NAV_DESKTOP_INFERIOR,
    { etiqueta: "Ayuda", icono: "ayuda", onClick: verRecorrido, recorrido: "ayuda" },
    { href: "/nosotros", etiqueta: "Acerca de nosotros", icono: "equipo" },
  ];

  async function cerrarSesion() {
    await salir();
    router.replace("/acceso");
  }

  // La marca: Kivo (con su logo, ver Marca.jsx).
  const encabezado = (
    <p className="px-3">
      <Marca />
    </p>
  );
  // Recuadro de abajo de la barra, como en los diseños (solo texto): blanco sobre el gris de la barra.
  const pie = (
    <div className="rounded-tarjeta bg-superficie p-4">
      <p className="text-sm font-semibold">Tu tienda, siempre cerca</p>
      <p className="mt-1 text-xs text-texto-suave">Todo listo para seguir vendiendo a tu manera.</p>
    </div>
  );

  return (
    <div className="flex flex-1" inert={recorridoActivo}>
      <BarraLateral
        encabezado={encabezado}
        grupos={grupos}
        pie={pie}
        tituloInferiores="Mi cuenta"
        itemsInferiores={inferiores}
        rutaActual={rutaActual}
      />

      <div className="flex min-w-0 flex-1 flex-col lg:pl-60">
        {/* Desktop: arriba a la derecha, la campana (sin recuadro, como el diseño) y el perfil con su desplegable */}
        <div className="hidden items-center justify-end gap-3 px-8 pt-6 lg:flex">
          <CampanaNotificaciones sinRecuadro />
          <MenuCuenta onCerrarSesion={cerrarSesion} />
        </div>
        {/* Cabecera mobile (#20): emprendimiento a la izquierda; WhatsApp, Clientes y notificaciones a la derecha.
            Van acá porque la barra de abajo tiene los 4 destinos del diseño (#152). */}
        <header className="mx-auto flex w-full max-w-movil items-center justify-between gap-2 px-4 pt-4 lg:hidden">
          <BotonEmprendimiento emprendimiento={emprendimientoActivo} />
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/bandeja"
              aria-label={noLeidas > 0 ? `WhatsApp: ${noLeidas} ${noLeidas === 1 ? "charla sin leer" : "charlas sin leer"}` : "WhatsApp"}
              aria-current={enBandeja ? "page" : undefined}
              className={`relative flex size-tactil items-center justify-center rounded-control border hover:bg-fondo focus-visible:outline-2 focus-visible:outline-primario ${enBandeja ? "border-acento bg-acento text-texto hover:bg-acento-hover" : "border-borde bg-superficie"}`}
            >
              <Icono nombre="burbuja" />
              {noLeidas > 0 && (
                <span className="absolute -top-1.5 -right-1.5 flex min-w-5 items-center justify-center rounded-full bg-primario px-1 text-[11px] font-semibold text-white">
                  {noLeidas > 9 ? "9+" : noLeidas}
                </span>
              )}
            </Link>
            <Link
              href="/clientes"
              aria-label="Clientes"
              aria-current={rutaActual.startsWith("/clientes") ? "page" : undefined}
              className={`flex size-tactil items-center justify-center rounded-control border hover:bg-fondo focus-visible:outline-2 focus-visible:outline-primario ${rutaActual.startsWith("/clientes") ? "border-acento bg-acento text-texto hover:bg-acento-hover" : "border-borde bg-superficie"}`}
            >
              <Icono nombre="clientes" />
            </Link>
            <CampanaNotificaciones />
          </div>
        </header>

        <div className="flex flex-1 flex-col pb-32 lg:pb-0">{children}</div>
      </div>

      {conBotonFlotante && <BotonFlotante href="/pedidos/nuevo">Nuevo pedido</BotonFlotante>}
      <BarraInferior items={NAV_MOBILE} rutaActual={rutaActual} />
    </div>
  );
}