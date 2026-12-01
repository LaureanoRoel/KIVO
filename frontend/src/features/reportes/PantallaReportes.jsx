"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { clasesBoton } from "@/components/atomos/Boton";
import Icono from "@/components/atomos/Icono";
import EstadoError from "@/components/moleculas/EstadoError";
import PantallaCarga from "@/components/moleculas/PantallaCarga";
import ContenedorPagina from "@/components/organismos/ContenedorPagina";
import { useSesion } from "@/features/auth/SesionContext";
import ControlInventario from "@/features/dashboard/ControlInventario";
import { useDatosNegocio } from "@/features/dashboard/useDatosNegocio";
import GraficoVentas from "@/features/reportes/GraficoVentas";
import RankingProductos from "@/features/reportes/RankingProductos";
import SelectorPeriodo from "@/features/reportes/SelectorPeriodo";
import TarjetasReporte from "@/features/reportes/TarjetasReporte";
import { calcularReporte } from "@/services/dashboard";

// "Métricas y stock" (#133, mapping desktop 2026-11-10): ventas, pedidos y cobros del período elegido, la evolución
// de la semana, el ranking y lo que hay que reponer. Mobile se llega tocando las ventas del Inicio; desktop,
// también desde la barra lateral. Cambiar el período no vuelve a pedir nada: recalcula con los mismos datos.
// Desktop (12 columnas): 3 tarjetas arriba; gráfico (7) + ranking (5); reposición a todo el ancho.
export default function PantallaReportes() {
  const { emprendimientoActivo } = useSesion();
  const emprendimientoId = emprendimientoActivo.id;
  const negocio = useDatosNegocio(emprendimientoId);
  const { pedidos, productos } = negocio;
  const [periodo, setPeriodo] = useState("hoy");
  const reporte = useMemo(() => calcularReporte(pedidos, productos, periodo), [pedidos, productos, periodo]);

  if (negocio.cargando) return <PantallaCarga mensaje="Armando tus reportes…" />;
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
      <header data-recorrido="estadisticas" className="flex flex-col gap-4 lg:col-span-12 xl:flex-row xl:items-start xl:justify-between">
        <div>
          <h1 className="text-titulo">Estadísticas</h1>
          <p className="text-texto-suave">
            <span className="lg:hidden">Ventas, cobros, ranking y reposición.</span>
            <span className="max-lg:hidden">Análisis de ventas, estado de cobros, ranking de productos y control de bajo stock.</span>
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SelectorPeriodo periodo={periodo} onCambiar={setPeriodo} className="sm:w-64" />
          {/* Solo desktop: en mobile está el botón flotante */}
          <Link href="/pedidos/nuevo" className={`${clasesBoton({ variante: "acento" })} shrink-0 max-lg:hidden`}>
            <Icono nombre="mas" className="size-4" />
            Nuevo pedido
          </Link>
        </div>
      </header>

      <TarjetasReporte reporte={reporte} className="lg:col-span-12" />

      {/* key: al cambiar de período, el gráfico arranca de cero (otros tramos) */}
      <GraficoVentas key={periodo} evolucion={reporte.evolucion} className="lg:col-span-12 xl:col-span-7" />
      <RankingProductos filas={reporte.ranking} periodo={periodo} className="lg:col-span-12 xl:col-span-5" />

      <ControlInventario
        disposicion="fila"
        titulo="Necesitan reposición"
        descripcion="Control rápido de bajo stock"
        items={negocio.itemsStock}
        criticas={reporte.stock.criticas.length}
        emprendimientoId={emprendimientoId}
        onStockGuardado={negocio.guardarStock}
        onCambiarActivo={negocio.cambiarDisponible}
        onError={negocio.avisarError}
        className="lg:col-span-12"
      />
    </ContenedorPagina>
  );
}
