"use client";

import { useEffect, useMemo, useState } from "react";
import Boton, { clasesBoton } from "@/components/atomos/Boton";
import CampoTexto from "@/components/atomos/CampoTexto";
import Icono from "@/components/atomos/Icono";
import Insignia from "@/components/atomos/Insignia";
import EstadoError from "@/components/moleculas/EstadoError";
import PantallaCarga from "@/components/moleculas/PantallaCarga";
import { useAvisos } from "@/components/organismos/Avisos";
import ContenedorPagina from "@/components/organismos/ContenedorPagina";
import Dialogo from "@/components/organismos/Dialogo";
import { useSesion } from "@/features/auth/SesionContext";
import DialogoCliente from "@/features/clientes/DialogoCliente";
import FichaCliente from "@/features/clientes/FichaCliente";
import { DIRECCIONES, FILTROS_CLIENTES, ORDENES_CLIENTES, pedidosDe, resumirClientes } from "@/features/clientes/resumen";
import { linkWhatsapp } from "@/features/pedidos/presentacion";
import { formatearDia, formatearMoneda, pluralizar } from "@/lib/formato";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { actualizarCliente, crearCliente, obtenerClientes, soloDigitos } from "@/services/clientes";
import { obtenerPedidos } from "@/services/pedidos";

const normalizar = (texto) => texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Columnas de la lista en desktop: cliente, pedidos y WhatsApp.
const columnas = "lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]";
const selectores = "h-12 w-full min-w-0 rounded-control border border-borde bg-superficie px-3 text-sm focus-visible:outline-2 focus-visible:outline-primario lg:w-52";

// Un cliente de la lista. En desktop es un renglón de la tabla; en el celular, una tarjeta (nombre arriba; pedidos
// y WhatsApp abajo). Tocarlo abre su ficha.
function FilaCliente({ fila, elegida, onElegir }) {
  const { cliente } = fila;
  return (
    <li
      className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-control p-3 lg:px-4 ${columnas} ${elegida ? "bg-acento-suave" : "hover:bg-fondo"}`}
    >
      <button
        type="button"
        onClick={onElegir}
        aria-current={elegida || undefined}
        className="col-span-2 flex min-h-tactil min-w-0 flex-col items-start justify-center rounded-control text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario lg:col-span-1"
      >
        <span className="sr-only">Ver la ficha de </span>
        <span className="max-w-full truncate font-semibold">{cliente.nombre}</span>
        <span className="text-sm text-texto-suave">{cliente.telefono || "Sin teléfono"}</span>
        <span className="text-xs text-texto-suave">
          {fila.pedidos ? `Compras ${formatearMoneda(fila.comprado)} · ${formatearDia(fila.ultimo)}` : "Sin compras registradas"}
        </span>
      </button>
      <div className="flex min-w-0 flex-col items-start gap-1 text-sm">
        {fila.pedidos > 0 ? (
          <>
            <span className="font-semibold">{pluralizar(fila.pedidos, "pedido")}</span>
            {fila.enCurso > 0 && <span className="text-xs text-texto-suave">{fila.enCurso} en curso</span>}
            {fila.debe > 0 && (
              <Insignia tono="alerta" icono="reloj">
                Debe {formatearMoneda(fila.debe)}
              </Insignia>
            )}
          </>
        ) : (
          <span className="text-texto-suave">Sin pedidos</span>
        )}
      </div>
      {cliente.telefono ? (
        <a
          href={linkWhatsapp(cliente.telefono)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Escribirle por WhatsApp a ${cliente.nombre}`}
          className={clasesBoton({ variante: "exito" })}
        >
          <Icono nombre="whatsapp" className="size-4" />
          WhatsApp
        </a>
      ) : (
        <span className="px-2 text-sm text-texto-suave">Sin teléfono</span>
      )}
    </li>
  );
}

// Clientes (nuevo diseño): la lista con lo que compró cada uno y lo que debe, y la ficha del elegido con sus datos,
// sus pedidos y "Crear pedido". Los clientes se guardan al cargar un pedido ("Cliente nuevo") o desde acá, con
// nombre, WhatsApp, dirección y observaciones (POST y PATCH /api/clients). Instagram, email y proveedores esperan
// a backend (#208).
export default function PantallaClientes() {
  const { emprendimientoActivo } = useSesion();
  const { mostrarAviso } = useAvisos();
  const emprendimientoId = emprendimientoActivo.id;
  const [formulario, setFormulario] = useState({ abierto: false, cliente: null }); // alta (cliente null) o edición
  const [intento, setIntento] = useState(0);
  const clave = `${emprendimientoId}:${intento}`;
  const [datos, setDatos] = useState({ clave: null, clientes: [], pedidos: [], error: null });
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState("todos");
  const [direccion, setDireccion] = useState("todas");
  const [orden, setOrden] = useState("recientes");
  const [elegidoId, setElegidoId] = useState(null);
  const [avisoFicha, setAvisoFicha] = useState(null);
  // La ficha va al costado desde xl (en lg no entra al lado de la tabla); antes, en un diálogo.
  const conPanel = useMediaQuery("(min-width: 80rem)");
  const esEscritorio = useMediaQuery("(min-width: 64rem)");

  useEffect(() => {
    let vigente = true;
    Promise.all([obtenerClientes(emprendimientoId), obtenerPedidos(emprendimientoId)])
      .then(([clientes, pedidos]) => vigente && setDatos({ clave, clientes, pedidos, error: null }))
      .catch((error) => vigente && setDatos({ clave, clientes: [], pedidos: [], error: error.message }));
    return () => {
      vigente = false;
    };
  }, [emprendimientoId, clave]);

  const filas = useMemo(() => resumirClientes(datos.clientes, datos.pedidos), [datos.clientes, datos.pedidos]);
  const visibles = useMemo(() => {
    const texto = normalizar(busqueda.trim());
    const digitos = soloDigitos(busqueda);
    return filas
      .filter((fila) => !texto || normalizar(fila.cliente.nombre).includes(texto) || (digitos && soloDigitos(fila.cliente.telefono).includes(digitos)))
      .filter(FILTROS_CLIENTES[filtro].cumple)
      .filter(DIRECCIONES[direccion].cumple)
      .sort(ORDENES_CLIENTES[orden].comparar);
  }, [filas, busqueda, filtro, direccion, orden]);

  if (datos.clave !== clave) return <PantallaCarga mensaje="Buscando tus clientes…" />;
  if (datos.error) {
    return (
      <ContenedorPagina>
        <div className="lg:col-span-8">
          <EstadoError mensaje={datos.error} onReintentar={() => setIntento((n) => n + 1)} />
        </div>
      </ContenedorPagina>
    );
  }

  // En desktop siempre hay una ficha a la vista (si no se eligió ninguno, la del primero de la lista).
  const elegida = visibles.find((fila) => fila.cliente.id === elegidoId) ?? (conPanel ? visibles[0] : null);
  const conPedidos = filas.filter((fila) => fila.pedidos > 0).length;
  const abrirFormulario = (cliente = null) => setFormulario({ abierto: true, cliente });

  function elegir(id) {
    setElegidoId(id);
    setAvisoFicha(null);
  }

  // Deja la lista al día con el cliente guardado, sin volver a pedir todo.
  const ponerAlDia = (guardado, esNuevo) =>
    setDatos((anterior) => ({
      ...anterior,
      clientes: esNuevo ? [...anterior.clientes, guardado] : anterior.clientes.map((c) => (c.id === guardado.id ? guardado : c)),
    }));

  // Alta o edición desde el diálogo. Si falla, el error vuelve al formulario.
  async function guardarCliente(valores) {
    const { cliente } = formulario;
    const guardado = cliente ? await actualizarCliente(emprendimientoId, cliente.id, valores) : await crearCliente(emprendimientoId, valores);
    ponerAlDia(guardado, !cliente);
    setFormulario({ abierto: false, cliente: null });
    if (cliente) {
      // Con la ficha abierta en un diálogo, el aviso flotante quedaría detrás: se avisa adentro de la ficha.
      setAvisoFicha(`Guardamos los datos de ${guardado.nombre}.`);
    } else {
      mostrarAviso({ tono: "exito", mensaje: `Listo, guardamos a ${guardado.nombre}.` });
      if (conPanel) elegir(guardado.id);
    }
  }

  // Observaciones escritas desde la ficha (PATCH con el resto de los datos como están).
  async function guardarNotas(cliente, notas) {
    const guardado = await actualizarCliente(emprendimientoId, cliente.id, {
      nombre: cliente.nombre,
      telefono: cliente.telefono,
      direccion: cliente.direccion ?? "",
      notas,
    });
    ponerAlDia(guardado, false);
  }

  const ficha = elegida && (
    <FichaCliente
      key={elegida.cliente.id}
      fila={elegida}
      pedidos={pedidosDe(elegida.cliente.id, datos.pedidos)}
      aviso={avisoFicha}
      conEncabezado={conPanel}
      onEditar={() => abrirFormulario(elegida.cliente)}
      onGuardarNotas={(notas) => guardarNotas(elegida.cliente, notas)}
    />
  );

  return (
    <ContenedorPagina>
      <header className="flex flex-col gap-4 lg:col-span-12 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-titulo">Clientes</h1>
          <p className="text-texto-suave">Tus contactos, sus pedidos y los detalles que importan.</p>
        </div>
        <Boton variante="acento" onClick={() => abrirFormulario()} className="self-start">
          <Icono nombre="mas" className="size-4" />
          Agregar nuevo cliente
        </Boton>
      </header>

      {filas.length === 0 ? (
        <div data-recorrido="clientes" className="flex flex-col items-center gap-3 rounded-tarjeta border border-borde bg-superficie p-8 text-center lg:col-span-8">
          <Icono nombre="clientes" className="size-8 text-texto-suave" />
          <p className="text-texto-suave">Todavía no tenés clientes guardados. Se guardan al cargar un pedido con “Cliente nuevo” o desde acá.</p>
          <Boton variante="acento" onClick={() => abrirFormulario()}>
            <Icono nombre="mas" className="size-4" />
            Agregar nuevo cliente
          </Boton>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3 lg:col-span-12 lg:flex-row">
            <label htmlFor="buscar-cliente-lista" className="sr-only">
              Buscar cliente por nombre o WhatsApp
            </label>
            <CampoTexto
              id="buscar-cliente-lista"
              type="search"
              placeholder="Buscar por nombre o WhatsApp…"
              autoComplete="off"
              value={busqueda}
              onChange={(evento) => setBusqueda(evento.target.value)}
            />
            {/* En el celular, los dos selectores van lado a lado para que la lista empiece más arriba */}
            <div className="grid grid-cols-2 gap-3 lg:flex lg:shrink-0">
              <label htmlFor="direccion-clientes" className="sr-only">
                Filtrar por dirección
              </label>
              <select id="direccion-clientes" value={direccion} onChange={(evento) => setDireccion(evento.target.value)} className={selectores}>
                {Object.entries(DIRECCIONES).map(([valor, { etiqueta }]) => (
                  <option key={valor} value={valor}>
                    {etiqueta}
                  </option>
                ))}
              </select>
              <label htmlFor="orden-clientes" className="sr-only">
                Ordenar clientes
              </label>
              <select id="orden-clientes" value={orden} onChange={(evento) => setOrden(evento.target.value)} className={selectores}>
                {Object.entries(ORDENES_CLIENTES).map(([valor, { etiqueta }]) => (
                  <option key={valor} value={valor}>
                    {etiqueta}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div role="group" aria-label="Filtrar clientes" className="flex flex-wrap gap-2 lg:col-span-12">
            {Object.entries(FILTROS_CLIENTES).map(([valor, { etiqueta, cumple }]) => (
              <button
                key={valor}
                type="button"
                aria-pressed={filtro === valor}
                onClick={() => setFiltro(valor)}
                className={`h-12 rounded-control px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario ${
                  filtro === valor ? "bg-primario text-white" : "border border-borde bg-superficie hover:bg-fondo"
                }`}
              >
                {etiqueta} · {filas.filter(cumple).length}
              </button>
            ))}
          </div>

          <section
            aria-labelledby="t-lista-clientes"
            data-recorrido="clientes"
            className="flex flex-col gap-3 self-start rounded-tarjeta border border-borde bg-superficie p-4 lg:col-span-12 lg:p-6 xl:col-span-8"
          >
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="t-lista-clientes" className="text-lg font-semibold">
                Lista de clientes
              </h2>
              <p className="text-sm text-texto-suave">{pluralizar(filas.length, "registrado")}</p>
            </div>
            {/* Títulos de las columnas, solo en desktop. */}
            <div aria-hidden="true" className={`hidden gap-x-3 px-4 text-xs font-semibold uppercase tracking-wide text-texto-suave lg:grid ${columnas}`}>
              <span>Cliente / contacto</span>
              <span>Pedidos</span>
              <span>WhatsApp</span>
            </div>
            {visibles.length === 0 ? (
              <p className="rounded-control bg-fondo p-6 text-center text-texto-suave">No encontramos clientes con esa búsqueda o esos filtros.</p>
            ) : (
              <ul aria-label="Clientes" className="flex flex-col gap-1">
                {visibles.map((fila) => (
                  <FilaCliente key={fila.cliente.id} fila={fila} elegida={elegida?.cliente.id === fila.cliente.id} onElegir={() => elegir(fila.cliente.id)} />
                ))}
              </ul>
            )}
            <div className="flex flex-col gap-0.5 border-t border-borde pt-3 text-sm">
              <p className="font-semibold">
                {pluralizar(filas.length, "cliente")} · {conPedidos} con pedidos asociados
              </p>
              <p className="text-texto-suave">{conPanel ? "Seleccioná un cliente para consultar sus datos y pedidos." : "Tocá un cliente para ver su ficha y sus pedidos."}</p>
            </div>
          </section>

          {conPanel && (
            <aside aria-label="Ficha del cliente" className="self-start rounded-tarjeta border border-borde bg-superficie p-6 xl:sticky xl:top-8 xl:col-span-4">
              {ficha ?? <p className="text-sm text-texto-suave">Elegí un cliente de la lista para ver su ficha.</p>}
            </aside>
          )}

          <p className="text-xs text-texto-suave lg:col-span-12">Guardá solo los datos necesarios para contactar al cliente y coordinar sus pedidos.</p>
        </>
      )}

      {!conPanel && (
        <Dialogo
          abierto={Boolean(elegida)}
          onCerrar={() => elegir(null)}
          titulo={elegida?.cliente.nombre ?? ""}
          antetitulo="Ficha del cliente"
          variante={esEscritorio ? "amplio" : "inferior"}
        >
          {ficha}
        </Dialogo>
      )}
      <DialogoCliente abierto={formulario.abierto} cliente={formulario.cliente} onGuardar={guardarCliente} onCerrar={() => setFormulario({ abierto: false, cliente: null })} />
    </ContenedorPagina>
  );
}
