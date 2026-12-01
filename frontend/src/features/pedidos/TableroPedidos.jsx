"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Boton, { clasesBoton } from "@/components/atomos/Boton";
import Icono from "@/components/atomos/Icono";
import EstadoError from "@/components/moleculas/EstadoError";
import EstadoVacio from "@/components/moleculas/EstadoVacio";
import PantallaCarga from "@/components/moleculas/PantallaCarga";
import { useAvisos } from "@/components/organismos/Avisos";
import ContenedorPagina from "@/components/organismos/ContenedorPagina";
import Dialogo from "@/components/organismos/Dialogo";
import DialogoConfirmar from "@/components/organismos/DialogoConfirmar";
import { useSesion } from "@/features/auth/SesionContext";
import DetallePedido from "@/features/pedidos/DetallePedido";
import BuscadorPedidos from "@/features/pedidos/BuscadorPedidos";
import DialogoEntrega from "@/features/pedidos/DialogoEntrega";
import DialogoStockInsuficiente from "@/features/pedidos/DialogoStockInsuficiente";
import { FILTROS_CANAL, FILTROS_COBRO, FILTROS_FECHA, filtrarPedidos } from "@/features/pedidos/filtros";
import { ESTADOS } from "@/features/pedidos/presentacion";
import TarjetaPedido from "@/features/pedidos/TarjetaPedido";
import { useAccionesPedido } from "@/features/pedidos/useAccionesPedido";
import { ESTADOS_DE_VENTA } from "@/services/dashboard";
import { cambiarCobro, cancelarPedido, completarDatos, obtenerPedidos } from "@/services/pedidos";
import { formatearMoneda, pluralizar } from "@/lib/formato";
import { useMediaQuery } from "@/lib/useMediaQuery";

const ACTIVOS = ["recibido", "en_preparacion", "listo"];
const FINALIZADOS = ["entregado", "cancelado"];
// Columnas del nuevo diseño. La tercera junta los listos y los entregados de hoy.
const COLUMNAS = [
  { estado: "recibido", titulo: "Recibidos" },
  { estado: "en_preparacion", titulo: "En preparación" },
  { estado: "listo", titulo: "Listos / entregados" },
];

const normalizar = (texto) => texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const sumar = (pedidos) => pedidos.reduce((total, p) => total + p.total, 0);
const esDeHoy = (fechaIso) => Boolean(fechaIso) && new Date(fechaIso).toDateString() === new Date().toDateString();
// En el celular la letra de los filtros es un poco más chica: si no, "Todos los canales" no entra en media fila.
const selector = (activo) =>
  `h-12 min-w-0 rounded-control border bg-superficie px-3 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-primario lg:text-sm ${activo ? "border-primario" : "border-borde"}`;
// Los tres números de arriba (pedidos en el tablero, en ventas y pendientes de cobro).
const caja = "flex flex-col gap-0.5 rounded-xl px-3 py-2.5 lg:flex-row lg:items-baseline lg:gap-3 lg:px-4 lg:py-3";
const numero = "text-lg font-semibold tabular-nums lg:text-2xl";
const rotulo = "text-xs leading-tight text-texto-suave";

// Gestión de pedidos (#58; nuevo diseño): arriba, cuántos pedidos hay en el tablero, cuánto suman en ventas y cuánto
// falta cobrar; filtros por canal, pago y entrega; y el tablero en tres columnas de color: Recibidos, En
// preparación y Listos / entregados (con los entregados de hoy, según su fecha de entrega). Los demás terminados
// están en "Ver entregados y cancelados".
// Desde la URL: ?pedido=<id> abre ese pedido (campana e Inicio), ?buscar=<texto> llega del buscador del Inicio y
// ?cobro=pendiente de "Por cobrar" (#132).
export default function TableroPedidos() {
  const { emprendimientoActivo } = useSesion();
  const { mostrarAviso } = useAvisos();
  const emprendimientoId = emprendimientoActivo.id;
  const parametros = useSearchParams();
  const esEscritorio = useMediaQuery("(min-width: 64rem)");

  const [resultado, setResultado] = useState({ clave: null, pedidos: [], error: null });
  const [intento, setIntento] = useState(0);
  const [pestana, setPestana] = useState("recibido");
  const [verFinalizados, setVerFinalizados] = useState(false);
  const [busqueda, setBusqueda] = useState(parametros.get("buscar") ?? "");
  const [filtroFecha, setFiltroFecha] = useState("todas"); // fecha prevista de entrega (#116)
  const [filtroCobro, setFiltroCobro] = useState(FILTROS_COBRO[parametros.get("cobro")] ? parametros.get("cobro") : "todos");
  const [filtroCanal, setFiltroCanal] = useState("todos");
  const [seleccionadoId, setSeleccionadoId] = useState(parametros.get("pedido"));
  const [revertirCobro, setRevertirCobro] = useState(null); // pedido pagado que se quiere pasar a pendiente
  const clave = `${emprendimientoId}:${intento}`;

  useEffect(() => {
    let vigente = true;
    obtenerPedidos(emprendimientoId)
      .then((pedidos) => vigente && setResultado({ clave, pedidos, error: null }))
      .catch((error) => vigente && setResultado({ clave, pedidos: [], error: error.message }));
    return () => {
      vigente = false;
    };
  }, [emprendimientoId, clave]);

  const { pedidos } = resultado;
  const seleccionado = pedidos.find((p) => p.id === seleccionadoId) ?? null;

  // Busca por número, cliente o producto; del más viejo al más nuevo (se prepara en el orden en que entró).
  const visibles = useMemo(() => {
    const texto = normalizar(busqueda.trim());
    return filtrarPedidos(pedidos, { fecha: filtroFecha, cobro: filtroCobro, canal: filtroCanal })
      .filter(
        (p) =>
          !texto ||
          String(p.numero).includes(texto) ||
          normalizar(p.cliente?.nombre ?? "").includes(texto) ||
          p.items.some((item) => normalizar(item.producto ?? "").includes(texto)),
      )
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }, [pedidos, busqueda, filtroFecha, filtroCobro, filtroCanal]);

  const hayFiltros = filtroFecha !== "todas" || filtroCobro !== "todos" || filtroCanal !== "todos";
  const limpiarFiltros = () => {
    setFiltroFecha("todas");
    setFiltroCobro("todos");
    setFiltroCanal("todos");
  };

  const deEstado = (estados) => visibles.filter((p) => estados.includes(p.estado));
  // La columna de listos suma los entregados de hoy (todavía no sabemos cuándo se entregó: se usa la fecha prevista).
  const deColumna = (estado) =>
    estado === "listo" ? [...deEstado(["listo"]), ...deEstado(["entregado"]).filter((p) => esDeHoy(p.fechaPrevista ?? p.createdAt))] : deEstado([estado]);

  function reemplazar(actualizado) {
    setResultado((anterior) => ({ ...anterior, pedidos: anterior.pedidos.map((p) => (p.id === actualizado.id ? actualizado : p)) }));
  }

  // Confirmar o cancelar mueve stock: se vuelven a pedir los pedidos (sin pantalla de carga) para que los
  // demás muestren la disponibilidad al día (#91).
  function refrescarEnSegundoPlano() {
    obtenerPedidos(emprendimientoId)
      .then((actualizados) => setResultado((anterior) => ({ ...anterior, pedidos: actualizados })))
      .catch(() => {}); // si falla, queda lo que ya se ve
  }

  // Avanzar, cancelar y cobrar (mismo hook que el Inicio). Si falta stock al confirmar, abre el modal de #6.
  const { ocupadoId, faltaStock, cerrarFaltaStock, porEntregar, cerrarEntrega, entregar, cobrarYEntregar, ejecutar, avanzar } = useAccionesPedido({
    emprendimientoId,
    onActualizado: reemplazar,
    onMovioStock: refrescarEnSegundoPlano,
  });

  function alAccionDelDetalle(tipo) {
    if (tipo === "avanzar") return avanzar(seleccionado);
    if (tipo === "cancelar") {
      return ejecutar(seleccionado, () => cancelarPedido(emprendimientoId, seleccionado.id), (p) => `Cancelamos el pedido #${p.numero}.`, {
        mueveStock: seleccionado.estado !== "recibido",
      });
    }
    // Pasar de pagado a pendiente deshace un cobro: se confirma antes (2026-11-21, "que no se equivoque").
    if (seleccionado.estadoCobro === "pagado") return setRevertirCobro(seleccionado);
    return cambiarCobroA(seleccionado, "pagado");
  }

  function cambiarCobroA(pedido, nuevo) {
    return ejecutar(
      pedido,
      () => cambiarCobro(emprendimientoId, pedido.id, nuevo),
      (p) => (nuevo === "pagado" ? `Listo, el pedido #${p.numero} figura como pagado.` : `El pedido #${p.numero} quedó con el pago pendiente.`),
    );
  }

  // "Actualizar y preparar" (#72): guarda la dirección y después intenta pasarlo a preparación.
  async function alCompletarDireccion(pedido, direccion) {
    const actualizado = await completarDatos(emprendimientoId, pedido.id, { direccion });
    reemplazar(actualizado);
    await avanzar(actualizado);
  }

  // Editar la entrega (#74). Si falla, el error vuelve al formulario para mostrarlo ahí.
  async function alEditarEntrega(pedido, datos) {
    const actualizado = await completarDatos(emprendimientoId, pedido.id, datos);
    reemplazar(actualizado);
    mostrarAviso({ mensaje: `Actualizamos la entrega del pedido #${actualizado.numero}.`, tono: "exito" });
  }

  if (resultado.clave !== clave) return <PantallaCarga mensaje="Buscando tus pedidos…" />;
  if (resultado.error) {
    return (
      <ContenedorPagina>
        <div className="lg:col-span-8">
          <EstadoError mensaje={resultado.error} onReintentar={() => setIntento((n) => n + 1)} />
        </div>
      </ContenedorPagina>
    );
  }

  const hayActivos = pedidos.some((p) => ACTIVOS.includes(p.estado)); // sin contar filtros ni búsqueda
  // Los números de arriba son los del tablero que se ve (con filtros). "En ventas" cuenta solo lo confirmado (#130):
  // lo Recibido todavía no es venta.
  const enTablero = COLUMNAS.flatMap(({ estado }) => deColumna(estado));
  const detalle = seleccionado && (
    <DetallePedido
      key={seleccionado.id}
      pedido={seleccionado}
      ocupado={ocupadoId === seleccionado.id}
      modalidades={emprendimientoActivo.modalidadesEntrega}
      onAccion={alAccionDelDetalle}
      onCompletarDireccion={alCompletarDireccion}
      onEditarEntrega={alEditarEntrega}
    />
  );
  const tarjeta = (pedido) => (
    <TarjetaPedido
      key={pedido.id}
      pedido={pedido}
      seleccionado={pedido.id === seleccionadoId}
      ocupado={ocupadoId === pedido.id}
      onAvanzar={avanzar}
      onVerDetalle={(p) => setSeleccionadoId(p.id)}
    />
  );
  const pieDeColumna = (estado, lista) =>
    lista.length > 0 && (
      <p className={`mt-auto pt-1 text-xs font-semibold ${ESTADOS[estado].titulo}`}>
        {pluralizar(lista.length, "pedido")} · {formatearMoneda(sumar(lista))}
      </p>
    );

  return (
    <ContenedorPagina>
      <header className="flex flex-col gap-4 lg:col-span-12">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-titulo">Gestión de pedidos</h1>
            <p className="text-texto-suave">De un mensaje a una nueva venta. Toda tu tienda, en un solo lugar.</p>
          </div>
          {/* Solo desktop: en mobile está el botón flotante. max-lg:hidden le gana al inline-flex del botón. */}
          <Link href="/pedidos/nuevo" className={`${clasesBoton({ variante: "acento" })} shrink-0 max-lg:hidden`}>
            <Icono nombre="mas" className="size-4" />
            Nuevo pedido
          </Link>
        </div>
        {/* En el celular, los tres en columnas chicas (número arriba); desde lg, número y texto en un renglón */}
        <ul aria-label="Resumen del tablero" data-recorrido="resumen-pedidos" className="grid grid-cols-3 gap-2 lg:gap-6">
          <li className={`${caja} border border-borde bg-superficie`}>
            <span className={numero}>{enTablero.length}</span>
            <span className={rotulo}>{enTablero.length === 1 ? "pedido en el tablero" : "pedidos en el tablero"}</span>
          </li>
          <li className={`${caja} border border-borde bg-superficie`}>
            <span className={numero}>{formatearMoneda(sumar(enTablero.filter((p) => ESTADOS_DE_VENTA.includes(p.estado))))}</span>
            <span className={rotulo}>en ventas</span>
          </li>
          <li className={`${caja} bg-cobro-pendiente`}>
            <span className={numero}>{formatearMoneda(sumar(enTablero.filter((p) => p.estadoCobro === "pendiente")))}</span>
            <span className={rotulo}>pendientes de cobro</span>
          </li>
        </ul>
      </header>

      {/* Controles + tablero, a todo el ancho: el detalle se abre encima, en un diálogo */}
      <div className="flex flex-col gap-4 lg:col-span-12 lg:gap-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="lg:w-80">
            <BuscadorPedidos emprendimientoId={emprendimientoId} pedidos={pedidos} valor={busqueda} onCambiar={setBusqueda} />
          </div>
          {/* Filtros (#116 y nuevo diseño): canal, pago y fecha de entrega */}
          <div className="grid grid-cols-2 gap-3 lg:flex">
            <label htmlFor="filtro-canal" className="sr-only">
              Filtrar por canal
            </label>
            <select id="filtro-canal" value={filtroCanal} onChange={(evento) => setFiltroCanal(evento.target.value)} className={selector(filtroCanal !== "todos")}>
              {Object.entries(FILTROS_CANAL).map(([valor, { etiqueta }]) => (
                <option key={valor} value={valor}>
                  {etiqueta}
                </option>
              ))}
            </select>
            <label htmlFor="filtro-cobro" className="sr-only">
              Filtrar por pago
            </label>
            <select id="filtro-cobro" value={filtroCobro} onChange={(evento) => setFiltroCobro(evento.target.value)} className={selector(filtroCobro !== "todos")}>
              {Object.entries(FILTROS_COBRO).map(([valor, { etiqueta }]) => (
                <option key={valor} value={valor}>
                  {etiqueta}
                </option>
              ))}
            </select>
            <label htmlFor="filtro-fecha" className="sr-only">
              Filtrar por fecha de entrega
            </label>
            <select
              id="filtro-fecha"
              value={filtroFecha}
              onChange={(evento) => setFiltroFecha(evento.target.value)}
              className={`${selector(filtroFecha !== "todas")} col-span-2 lg:col-span-1`}
            >
              {Object.entries(FILTROS_FECHA).map(([valor, { etiqueta }]) => (
                <option key={valor} value={valor}>
                  {etiqueta}
                </option>
              ))}
            </select>
          </div>
          {hayFiltros && (
            <Boton variante="texto" onClick={limpiarFiltros} className="self-start lg:self-auto">
              Limpiar filtros
            </Boton>
          )}
          <Boton variante="texto" onClick={() => setVerFinalizados((valor) => !valor)} className="self-start lg:ml-auto lg:self-auto">
            {verFinalizados ? "Volver al tablero" : "Ver entregados y cancelados"}
          </Boton>
        </div>

        {verFinalizados ? (
          <section aria-labelledby="t-finalizados" className="flex flex-col gap-4">
            <h2 id="t-finalizados" className="text-lg font-semibold">
              Entregados y cancelados
            </h2>
            {deEstado(FINALIZADOS).length === 0 ? (
              <p className="text-sm text-texto-suave">Todavía no hay pedidos terminados.</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{deEstado(FINALIZADOS).map(tarjeta)}</div>
            )}
          </section>
        ) : !hayActivos ? (
          <EstadoVacio
            data-recorrido="tablero"
            icono="pedidos"
            titulo="Aún no tenés pedidos activos."
            texto="Cuando entre un pedido, lo vas a ver acá para prepararlo."
          >
            <Link href="/pedidos/nuevo" className={clasesBoton({ variante: "acento" })}>
              <Icono nombre="mas" className="size-4" />
              Cargar mi primer pedido
            </Link>
          </EstadoVacio>
        ) : esEscritorio ? (
          // Desktop: 3 columnas de color, una por etapa (#54, nuevo diseño)
          <div className="grid grid-cols-3 gap-5">
            {COLUMNAS.map(({ estado, titulo }) => {
              const lista = deColumna(estado);
              return (
                <section
                  key={estado}
                  aria-labelledby={`columna-${estado}`}
                  data-recorrido={`columna-${estado}`}
                  className={`flex flex-col gap-3 rounded-2xl p-4 ${ESTADOS[estado].columna}`}
                >
                  <header className="flex items-center justify-between gap-2">
                    <h2 id={`columna-${estado}`} className={`text-xs font-semibold tracking-wide uppercase ${ESTADOS[estado].titulo}`}>
                      {titulo}
                    </h2>
                    <span className="flex h-7 min-w-7 items-center justify-center rounded-[9px] bg-superficie px-2 text-xs font-semibold">
                      {lista.length}
                      <span className="sr-only"> {lista.length === 1 ? "pedido" : "pedidos"}</span>
                    </span>
                  </header>
                  {lista.length === 0 ? <p className="text-sm text-texto-suave">Nada por acá.</p> : lista.map(tarjeta)}
                  {pieDeColumna(estado, lista)}
                </section>
              );
            })}
          </div>
        ) : (
          // Mobile: pestañas tipo chip (#6, #54) y la lista con el color de la etapa
          <>
            <div role="tablist" aria-label="Etapas del pedido" data-recorrido="etapas" className="grid grid-cols-3 gap-2">
              {COLUMNAS.map(({ estado }) => (
                <button
                  key={estado}
                  type="button"
                  role="tab"
                  aria-selected={pestana === estado}
                  onClick={() => setPestana(estado)}
                  className={`h-12 rounded-control px-1 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario ${pestana === estado ? "bg-primario text-white" : "border border-borde bg-superficie text-texto"}`}
                >
                  {ESTADOS[estado].plural} {deColumna(estado).length}
                </button>
              ))}
            </div>
            <div role="tabpanel" className={`flex flex-col gap-3 rounded-2xl p-3 ${ESTADOS[pestana].columna}`}>
              {deColumna(pestana).length === 0 ? <p className="p-1 text-sm text-texto-suave">No hay pedidos en esta etapa.</p> : deColumna(pestana).map(tarjeta)}
              {pieDeColumna(pestana, deColumna(pestana))}
            </div>
          </>
        )}
      </div>

      {/* Detalle del pedido: en desktop, centrado y con el fondo desenfocado para que la atención quede en ese
          pedido (reunión de diseño del 2026-11-23); en mobile, panel inferior (#54). */}
      <Dialogo
        variante={esEscritorio ? "amplio" : "inferior"}
        titulo="Detalle del pedido"
        abierto={Boolean(seleccionado)}
        onCerrar={() => setSeleccionadoId(null)}
      >
        {detalle}
      </Dialogo>

      {/* Stock insuficiente al confirmar (#6): modal centrado con salida clara */}
      <DialogoStockInsuficiente datos={faltaStock} onCerrar={cerrarFaltaStock} />
      <DialogoEntrega pedido={porEntregar} onEntregar={entregar} onCobrarYEntregar={cobrarYEntregar} onCerrar={cerrarEntrega} />
      <DialogoConfirmar
        abierto={Boolean(revertirCobro)}
        titulo={revertirCobro ? `¿Marcamos el pedido #${revertirCobro.numero} como pendiente de pago?` : ""}
        textoConfirmar="Sí, marcar como pendiente"
        variante="peligro"
        onCerrar={() => setRevertirCobro(null)}
        onConfirmar={() => {
          const pedido = revertirCobro;
          setRevertirCobro(null);
          cambiarCobroA(pedido, "pendiente");
        }}
      >
        <p>
          Va a dejar de figurar como pagado ({revertirCobro && formatearMoneda(revertirCobro.total)}) y vuelve a contar en “Por cobrar”. Hacelo solo si el
          pago no se acreditó.
        </p>
      </DialogoConfirmar>
    </ContenedorPagina>
  );
}
