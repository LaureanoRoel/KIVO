"use client";

import { useId, useState } from "react";
import Link from "next/link";
import Boton, { clasesBoton } from "@/components/atomos/Boton";
import Icono from "@/components/atomos/Icono";
import Insignia from "@/components/atomos/Insignia";
import { useAvisos } from "@/components/organismos/Avisos";
import ContenedorPagina from "@/components/organismos/ContenedorPagina";
import { useSesion } from "@/features/auth/SesionContext";
import FormularioTarjetaEmprendimiento from "@/features/emprendimientos/FormularioTarjetaEmprendimiento";
import PasosConfiguracion from "@/features/emprendimientos/PasosConfiguracion";
import TarjetaEmprendimiento from "@/features/emprendimientos/TarjetaEmprendimiento";
import { ordinal } from "@/features/emprendimientos/textos";
import { MAX_EMPRENDIMIENTOS } from "@/services/auth";

// Lugar todavía libre (tarjeta punteada). Solo se puede llenar de a uno: el botón lleva al formulario abierto.
function LugarLibre({ numero, anterior, onAgregar }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 rounded-tarjeta border-2 border-dashed border-borde p-6 text-center">
      <span className="flex size-14 items-center justify-center rounded-tarjeta bg-primario-suave text-texto-suave">
        <Icono nombre="cajaMas" className="size-7" />
      </span>
      <h3 className="text-2xl font-semibold">Espacio para {ordinal(numero)} emprendimiento</h3>
      <p className="text-texto-suave">
        Tu cuenta permite administrar hasta {MAX_EMPRENDIMIENTOS} negocios independientes, cada uno con su propio catálogo y tablero de
        pedidos.
      </p>
      <Boton variante="secundario" anchoCompleto onClick={onAgregar}>
        + Agregar {ordinal(numero)} emprendimiento
      </Boton>
      <p className="text-sm text-texto-suave">Primero guardá el {anterior}. Podés activarlo ahora o más adelante desde el selector.</p>
    </div>
  );
}

// "Configuración inicial" (/onboarding, mapping desktop): los hasta 3 emprendimientos de la cuenta en tarjetas.
// - Los que ya existen se ven con sus datos y se editan ahí mismo ("Editar datos" → PATCH /api/business/:id).
// - El primer lugar libre es un formulario abierto ("En configuración") y los que siguen, tarjetas punteadas.
// - El 1.er emprendimiento queda activo; el 2.do y el 3.er se suman sin cambiar el que se está usando.
// Se llega al crear la cuenta (no tiene ninguno) y desde "+ Crear N emprendimiento" del selector.
export default function ConfiguracionInicial() {
  const { sesion, crearEmprendimiento, actualizarEmprendimiento } = useSesion();
  const { mostrarAviso } = useAvisos();
  const [editandoId, setEditandoId] = useState(null);
  const idBase = useId();
  const { emprendimientos, emprendimientoActivoId } = sesion;
  const cantidad = emprendimientos.length;
  const idNombreNuevo = `${idBase}-nuevo`;

  async function crear(datos) {
    const esPrimero = cantidad === 0;
    await crearEmprendimiento(datos, { activar: esPrimero });
    mostrarAviso({
      tono: "exito",
      mensaje: esPrimero ? `¡Listo! Creamos “${datos.nombre}”.` : `¡Listo! Sumamos “${datos.nombre}”. Pasá a ese emprendimiento desde el selector cuando quieras.`,
    });
  }

  async function guardar(emprendimiento, datos) {
    // Se manda el emprendimiento entero: si faltaran el logo o el saludo, el PATCH los borraría.
    const { aviso } = await actualizarEmprendimiento(emprendimiento.id, {
      ...emprendimiento,
      ...datos,
      whatsapp: datos.whatsapp ?? emprendimiento.whatsapp,
    });
    setEditandoId(null);
    mostrarAviso({ tono: aviso ? "neutro" : "exito", mensaje: aviso ?? `Guardamos los cambios de “${datos.nombre}”.` });
  }

  function irAlFormulario() {
    const campo = document.getElementById(idNombreNuevo);
    campo?.scrollIntoView({ behavior: "smooth", block: "center" });
    campo?.focus({ preventScroll: true });
  }

  function tarjeta(indice) {
    const numero = indice + 1;
    const emprendimiento = emprendimientos[indice];
    if (emprendimiento && editandoId === emprendimiento.id) {
      return (
        <FormularioTarjetaEmprendimiento
          numero={numero}
          idNombre={`${idBase}-editar`}
          textoGuardar="Guardar cambios"
          emprendimiento={emprendimiento}
          onGuardar={(datos) => guardar(emprendimiento, datos)}
          onCancelar={() => setEditandoId(null)}
        />
      );
    }
    if (emprendimiento) {
      return (
        <TarjetaEmprendimiento
          emprendimiento={emprendimiento}
          numero={numero}
          activo={emprendimiento.id === emprendimientoActivoId}
          onEditar={() => setEditandoId(emprendimiento.id)}
        />
      );
    }
    if (indice === cantidad) {
      // key: al guardarse, el lugar siguiente arranca con un formulario vacío.
      return (
        <FormularioTarjetaEmprendimiento
          key={cantidad}
          numero={numero}
          idNombre={idNombreNuevo}
          textoGuardar={`Guardar ${ordinal(numero)} emprendimiento`}
          onGuardar={crear}
        />
      );
    }
    return <LugarLibre numero={numero} anterior={ordinal(cantidad + 1)} onAgregar={irAlFormulario} />;
  }

  return (
    <ContenedorPagina>
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between lg:col-span-12">
        {cantidad > 0 && (
          <nav aria-label="Estás en" className="text-sm">
            <ol className="flex items-center gap-2">
              <li>
                <Link href="/configuracion" className="text-texto-suave hover:text-texto hover:underline">
                  Configuración
                </Link>
              </li>
              <li aria-hidden="true">
                <Icono nombre="chevronAbajo" className="size-4 -rotate-90 text-texto-suave" />
              </li>
              <li aria-current="page" className="font-medium">
                Configuración inicial
              </li>
            </ol>
          </nav>
        )}
        <span className="sm:ml-auto">
          <Insignia>Capacidad de cuenta: hasta {MAX_EMPRENDIMIENTOS} tiendas</Insignia>
        </span>
      </div>

      <header className="flex flex-col gap-2 lg:col-span-12">
        <h1 className="text-titulo">¡Te damos la bienvenida! Configurá tu emprendimiento.</h1>
        <p className="text-texto-suave lg:text-lg">
          Podés gestionar hasta {MAX_EMPRENDIMIENTOS} emprendimientos en simultáneo y cambiar entre ellos con un clic desde{" "}
          <span className="lg:hidden">tu emprendimiento, arriba a la izquierda.</span>
          <span className="max-lg:hidden">el panel lateral.</span>
        </p>
      </header>

      <div className="lg:col-span-12">
        <PasosConfiguracion pasoActual={cantidad === 0 ? 0 : 1} />
      </div>

      <section aria-labelledby={`${idBase}-titulo`} className="flex flex-col gap-4 lg:col-span-12">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id={`${idBase}-titulo`} className="text-xl font-semibold">
            Tus emprendimientos
          </h2>
          <Insignia>
            {cantidad} de {MAX_EMPRENDIMIENTOS} emprendimientos
          </Insignia>
        </div>
        <ul className="grid gap-4 lg:grid-cols-3 lg:gap-6">
          {Array.from({ length: MAX_EMPRENDIMIENTOS }, (_, indice) => (
            <li key={indice} className="min-w-0">
              {tarjeta(indice)}
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-label="Estado de la configuración"
        className="flex flex-col gap-4 rounded-tarjeta border border-borde bg-superficie p-5 lg:col-span-12 lg:flex-row lg:items-center lg:justify-between"
      >
        {cantidad > 0 ? (
          <>
            <p className="flex items-center gap-3 text-sm">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-exito text-exito">
                <Icono nombre="check" className="size-4" />
              </span>
              {cantidad} de {MAX_EMPRENDIMIENTOS} emprendimientos configurados · Podés alternar entre ellos en cualquier momento.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:shrink-0">
              <Link href="/dashboard" className={clasesBoton({ variante: "secundario" })}>
                Omitir por ahora
              </Link>
              <Link href="/dashboard" className={clasesBoton()}>
                Ir al Resumen principal
                <Icono nombre="flechaDerecha" className="size-4" />
              </Link>
            </div>
          </>
        ) : (
          <p className="text-sm text-texto-suave">Creá tu primer emprendimiento para empezar a cargar productos y pedidos.</p>
        )}
      </section>
    </ContenedorPagina>
  );
}
