"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clasesBoton } from "@/components/atomos/Boton";
import Icono from "@/components/atomos/Icono";
import EstadoError from "@/components/moleculas/EstadoError";
import EstadoVacio from "@/components/moleculas/EstadoVacio";
import PantallaCarga from "@/components/moleculas/PantallaCarga";
import ContenedorPagina from "@/components/organismos/ContenedorPagina";
import { useSesion } from "@/features/auth/SesionContext";
import FormularioProducto from "@/features/catalogo/FormularioProducto";
import HistorialStock from "@/features/catalogo/HistorialStock";
import { actualizarProducto, crearProducto, obtenerProducto } from "@/services/catalogo";

function Encabezado({ titulo, descripcion }) {
  return (
    <header className="flex flex-col gap-2 lg:col-span-12">
      <Link href="/catalogo" className="-ml-2 flex min-h-tactil w-fit items-center gap-2 rounded-control px-2 text-sm text-texto-suave hover:text-texto">
        <Icono nombre="flechaIzquierda" className="size-4" />
        Volver al catálogo
      </Link>
      <h1 className="text-titulo">{titulo}</h1>
      <p className="text-texto-suave">{descripcion}</p>
    </header>
  );
}

// Alta (sin productoId) o edición (con productoId) de un producto (#37, #38).
export default function PantallaProducto({ productoId }) {
  const router = useRouter();
  const { emprendimientoActivo } = useSesion();
  const emprendimientoId = emprendimientoActivo.id;
  const esEdicion = Boolean(productoId);
  const [carga, setCarga] = useState({ clave: null, producto: null, error: null });
  const [intento, setIntento] = useState(0);
  const clave = `${emprendimientoId}:${productoId}:${intento}`;

  useEffect(() => {
    if (!esEdicion) return;
    let vigente = true;
    obtenerProducto(emprendimientoId, productoId)
      .then((producto) => vigente && setCarga({ clave, producto, error: null }))
      .catch((error) => vigente && setCarga({ clave, producto: null, error: error.message }));
    return () => {
      vigente = false;
    };
  }, [esEdicion, emprendimientoId, productoId, clave]);

  async function guardar(datos) {
    const guardado = esEdicion
      ? await actualizarProducto(emprendimientoId, productoId, datos)
      : await crearProducto(emprendimientoId, datos);
    // sinFoto: el producto quedó guardado pero backend no guardó la foto (ver catalogo-api.js): el listado lo avisa.
    router.push(`/catalogo?guardado=${encodeURIComponent(guardado.nombre)}${guardado.sinFoto ? "&sinFoto=1" : ""}`);
  }

  if (esEdicion && carga.clave !== clave) return <PantallaCarga mensaje="Buscando el producto…" />;
  if (esEdicion && carga.error) {
    return (
      <ContenedorPagina>
        <div className="lg:col-span-8">
          <EstadoError mensaje={carga.error} onReintentar={() => setIntento((n) => n + 1)} />
        </div>
      </ContenedorPagina>
    );
  }

  // Inexistente o de otro emprendimiento: nunca se muestra (docs/decisiones.md §6).
  if (esEdicion && !carga.producto) {
    return (
      <ContenedorPagina>
        <div className="lg:col-span-8">
          <EstadoVacio icono="catalogo" titulo="No encontramos este producto" texto="Puede que no exista o que sea de otro emprendimiento.">
            <Link href="/catalogo" className={clasesBoton({ variante: "secundario" })}>
              Volver al catálogo
            </Link>
          </EstadoVacio>
        </div>
      </ContenedorPagina>
    );
  }

  return (
    <ContenedorPagina>
      <Encabezado
        titulo={esEdicion ? "Editar producto" : "Nuevo producto"}
        descripcion={esEdicion ? "Cambiá los datos, el stock o desde cuándo avisarte para reponer." : "Completá lo básico. Las variantes son opcionales."}
      />
      {/* key: si cambia el producto, el formulario arranca de cero con sus datos */}
      <FormularioProducto key={clave} producto={carga.producto} onGuardar={guardar} />
      {esEdicion && <HistorialStock emprendimientoId={emprendimientoId} productoId={productoId} />}
    </ContenedorPagina>
  );
}
