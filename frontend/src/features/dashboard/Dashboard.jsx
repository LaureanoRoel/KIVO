"use client";

import { useMemo } from "react";
import Icono from "@/components/atomos/Icono";
import EstadoError from "@/components/moleculas/EstadoError";
import PantallaCarga from "@/components/moleculas/PantallaCarga";
import ContenedorPagina from "@/components/organismos/ContenedorPagina";
import { useSesion } from "@/features/auth/SesionContext";
import BannerInicio from "@/features/dashboard/BannerInicio";
import CalendarioInicio from "@/features/dashboard/CalendarioInicio";
import CatalogoInicio from "@/features/dashboard/CatalogoInicio";
import EntregasPendientes from "@/features/dashboard/EntregasPendientes";
import NuevosPedidos from "@/features/dashboard/NuevosPedidos";
import { useDatosNegocio } from "@/features/dashboard/useDatosNegocio";
import VentasSemana from "@/features/dashboard/VentasSemana";
import { calcularResumen, ventasUltimaSemana } from "@/services/dashboard";

// "24 nov 2026", para la cajita de la fecha. Se arma a mano: con day + month + year, Chrome escribe "24 de nov de 2026".
function hoyCorto() {
  const hoy = new Date();
  return `${hoy.getDate()} ${hoy.toLocaleDateString("es-AR", { month: "short" }).replace(".", "")} ${hoy.getFullYear()}`;
}

// Inicio (nuevo diseño; antes "Resumen", #132). Arriba, el saludo y la fecha. A la izquierda, el banner rosa para
// cargar un pedido junto a las ventas de la semana, los nuevos pedidos y las entregas pendientes. A la derecha,
// el calendario de la semana y algunos productos del catálogo, con el aviso de stock crítico.
// Los datos se traen una vez (useDatosNegocio) y los números se recalculan solos (useMemo).
// En pantallas medianas (lg) todo va a lo ancho; la columna de la derecha aparece desde xl, como en el diseño.
export default function Dashboard() {
  const { sesion, emprendimientoActivo } = useSesion();
  const negocio = useDatosNegocio(emprendimientoActivo.id);
  const { pedidos, productos } = negocio;
  const resumen = useMemo(() => calcularResumen(pedidos, productos), [pedidos, productos]);
  const semana = useMemo(() => ventasUltimaSemana(pedidos), [pedidos]);

  if (negocio.cargando) return <PantallaCarga mensaje="Armando tu resumen…" />;
  if (negocio.error) {
    return (
      <ContenedorPagina>
        <div className="lg:col-span-8">
          <EstadoError mensaje={negocio.error} onReintentar={negocio.reintentar} />
        </div>
      </ContenedorPagina>
    );
  }

  return (
    <ContenedorPagina>
      <header className="flex flex-col gap-3 lg:col-span-12 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-titulo">Hola, {sesion.usuario.nombre.split(" ")[0]}</h1>
          <p className="text-texto-suave">¡Qué bueno tenerte acá! Este es el resumen de tu tienda.</p>
        </div>
        <p className="inline-flex h-11 shrink-0 items-center gap-2 self-start rounded-control border border-borde bg-superficie px-4 text-sm font-semibold">
          <Icono nombre="calendario" className="size-4 text-texto-suave" />
          {hoyCorto()} · Esta semana
        </p>
      </header>

      <div className="flex flex-col gap-4 lg:col-span-12 lg:gap-6 xl:col-span-8">
        <div className="grid gap-4 lg:grid-cols-[15.5rem_minmax(0,1fr)] lg:gap-6">
          <BannerInicio />
          <VentasSemana semana={semana} porCobrar={resumen.porCobrar} />
        </div>
        <NuevosPedidos pedidos={pedidos} />
        <EntregasPendientes pedidos={pedidos} />
      </div>

      {/* items-start: en lg van lado a lado y el calendario no se estira hasta el alto del catálogo */}
      <div className="grid content-start items-start gap-4 lg:col-span-12 lg:grid-cols-2 lg:gap-6 xl:col-span-4 xl:grid-cols-1">
        <CalendarioInicio pedidos={pedidos} />
        <CatalogoInicio productos={productos} criticas={resumen.stock.criticas} />
      </div>
    </ContenedorPagina>
  );
}
