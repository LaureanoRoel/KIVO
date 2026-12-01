"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Boton from "@/components/atomos/Boton";
import Icono from "@/components/atomos/Icono";
import EstadoError from "@/components/moleculas/EstadoError";
import PantallaCarga from "@/components/moleculas/PantallaCarga";
import ContenedorPagina from "@/components/organismos/ContenedorPagina";
import { useSesion } from "@/features/auth/SesionContext";
import { claveDia, desdeClave, nombreDelDia, nombreDelMes, pedidosPorDia, tipoDe } from "@/features/calendario/agenda";
import CalendarioMes from "@/features/calendario/CalendarioMes";
import { descargarIcs } from "@/features/calendario/exportar";
import PedidosDelDia from "@/features/calendario/PedidosDelDia";
import { formatearHora, pluralizar } from "@/lib/formato";
import { ESTADOS_ACTIVOS, obtenerPedidos } from "@/services/pedidos";

const FILTROS = { todo: "Todo", entrega: "Entregas", retiro: "Retiros" };
const primeroDelMes = (fecha) => new Date(fecha.getFullYear(), fecha.getMonth(), 1);

// Calendario (nuevo diseño): el mes con las entregas y retiros de los pedidos (su fecha prevista) y, al costado,
// los del día elegido, con filtros. Con los colores del Inicio: el mes en la caja menta (como "Tu calendario") y
// los pedidos del día en la caja lila (como "Entregas pendientes"). Cada pedido se puede pasar a Google Calendar y
// "Descargar para tu calendario" baja un .ics con todos los pedidos en curso (Google, Apple u Outlook).
// Los recordatorios y notas propias del diseño ("Nuevo evento") necesitan backend: todavía no están.
export default function PantallaCalendario() {
  const { emprendimientoActivo } = useSesion();
  const emprendimientoId = emprendimientoActivo.id;
  const [intento, setIntento] = useState(0);
  const clave = `${emprendimientoId}:${intento}`;
  const [datos, setDatos] = useState({ clave: null, pedidos: [], error: null });
  // ?dia=2026-11-26 (desde "Tu calendario" del Inicio): arranca en ese día. Si no viene o no es una fecha, hoy.
  const diaPedido = useSearchParams().get("dia");
  const inicial = /^\d{4}-\d{2}-\d{2}$/.test(diaPedido ?? "") && !Number.isNaN(desdeClave(diaPedido).getTime()) ? diaPedido : claveDia(new Date());
  const [mes, setMes] = useState(() => primeroDelMes(desdeClave(inicial)));
  const [seleccionado, setSeleccionado] = useState(inicial);
  const [filtro, setFiltro] = useState("todo");

  useEffect(() => {
    let vigente = true;
    obtenerPedidos(emprendimientoId)
      .then((pedidos) => vigente && setDatos({ clave, pedidos, error: null }))
      .catch((error) => vigente && setDatos({ clave, pedidos: [], error: error.message }));
    return () => {
      vigente = false;
    };
  }, [emprendimientoId, clave]);

  const porDia = useMemo(() => pedidosPorDia(datos.pedidos), [datos.pedidos]);

  if (datos.clave !== clave) return <PantallaCarga mensaje="Armando tu calendario…" />;
  if (datos.error) {
    return (
      <ContenedorPagina>
        <div className="lg:col-span-8">
          <EstadoError mensaje={datos.error} onReintentar={() => setIntento((n) => n + 1)} />
        </div>
      </ContenedorPagina>
    );
  }

  const ahora = new Date();
  const delDia = porDia.get(seleccionado) ?? [];
  const cuantos = { todo: delDia.length, entrega: delDia.filter((p) => tipoDe(p) === "entrega").length, retiro: delDia.filter((p) => tipoDe(p) === "retiro").length };
  const visibles = filtro === "todo" ? delDia : delDia.filter((p) => tipoDe(p) === filtro);
  const prefijoMes = claveDia(mes).slice(0, 7);
  const delMes = [...porDia].filter(([dia]) => dia.startsWith(prefijoMes)).reduce((total, [, lista]) => total + lista.length, 0);
  const enCurso = datos.pedidos.filter((p) => p.fechaPrevista && ESTADOS_ACTIVOS.includes(p.estado));
  const proximo = enCurso.filter((p) => new Date(p.fechaPrevista) >= ahora).sort((a, b) => new Date(a.fechaPrevista) - new Date(b.fechaPrevista))[0];

  function elegirDia(dia) {
    setSeleccionado(dia);
    setFiltro("todo");
    const fecha = desdeClave(dia);
    if (fecha.getMonth() !== mes.getMonth() || fecha.getFullYear() !== mes.getFullYear()) setMes(primeroDelMes(fecha));
  }

  function irAHoy() {
    setMes(primeroDelMes(ahora));
    elegirDia(claveDia(ahora));
  }

  return (
    <ContenedorPagina>
      <header className="flex flex-col gap-4 lg:col-span-12 xl:flex-row xl:items-start xl:justify-between">
        <div>
          <h1 className="text-titulo">Calendario</h1>
          <p className="text-texto-suave">Entregas y retiros de tus pedidos, día por día.</p>
        </div>
        <div className="flex flex-wrap gap-3 self-start">
          <Boton variante="secundario" onClick={irAHoy}>
            Hoy
          </Boton>
          <Boton variante="secundario" disabled={enCurso.length === 0} onClick={() => descargarIcs(enCurso, window.location.origin)}>
            <Icono nombre="calendario" className="size-4" />
            Descargar para tu calendario
          </Boton>
        </div>
      </header>

      <section aria-label={`Pedidos de ${nombreDelMes(mes)}`} data-recorrido="calendario" className="flex flex-col gap-3 rounded-tarjeta bg-menta p-4 text-texto lg:col-span-8 lg:self-start lg:p-6">
        <CalendarioMes
          mes={mes}
          porDia={porDia}
          seleccionado={seleccionado}
          onElegir={elegirDia}
          onCambiarMes={(salto) => setMes(new Date(mes.getFullYear(), mes.getMonth() + salto, 1))}
          ahora={ahora}
          detallado
        />
        <p className="text-sm text-menta-texto">
          {delMes ? `${pluralizar(delMes, "pedido")} con fecha en ${nombreDelMes(mes).toLowerCase()}.` : `Sin pedidos con fecha en ${nombreDelMes(mes).toLowerCase()}.`}
        </p>
      </section>

      <aside aria-labelledby="dia-elegido" className="flex flex-col gap-4 rounded-tarjeta bg-lila p-4 text-texto lg:col-span-4 lg:self-start lg:p-6">
        <div>
          <h2 id="dia-elegido" className="text-lg font-semibold">
            {nombreDelDia(desdeClave(seleccionado))}
          </h2>
          <p className="text-sm text-lila-texto">
            {delDia.length
              ? `${pluralizar(cuantos.entrega, "entrega")} y ${pluralizar(cuantos.retiro, "retiro")}`
              : "Sin entregas ni retiros"}
          </p>
        </div>
        {delDia.length > 0 && (
          <div role="group" aria-label="Mostrar" className="flex flex-wrap gap-2">
            {Object.entries(FILTROS).map(([valor, etiqueta]) => (
              <button
                key={valor}
                type="button"
                aria-pressed={filtro === valor}
                onClick={() => setFiltro(valor)}
                className={`h-10 rounded-control px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario ${
                  filtro === valor ? "bg-primario text-white" : "bg-white/70 hover:bg-superficie"
                }`}
              >
                {etiqueta} · {cuantos[valor]}
              </button>
            ))}
          </div>
        )}
        <PedidosDelDia pedidos={visibles} ahora={ahora} />
        {proximo && (
          <p className="rounded-control bg-white/60 p-3 text-sm">
            <span className="font-semibold">Próximo:</span> {nombreDelDia(new Date(proximo.fechaPrevista))} · {formatearHora(proximo.fechaPrevista)} ·{" "}
            {proximo.cliente?.nombre ?? `pedido #${proximo.numero}`}
          </p>
        )}
        <p className="text-xs text-lila-texto">
          “Descargar para tu calendario” baja un archivo .ics con los pedidos en curso: se importa en Google Calendar, Apple u Outlook.
        </p>
      </aside>
    </ContenedorPagina>
  );
}
