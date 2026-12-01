"use client";

import { useState } from "react";
import Boton from "@/components/atomos/Boton";
import CampoTexto from "@/components/atomos/CampoTexto";
import Icono from "@/components/atomos/Icono";
import Insignia from "@/components/atomos/Insignia";
import MiniaturaProducto from "@/components/atomos/MiniaturaProducto";
import { coincideBusqueda, esAPedido, esSeleccionable, FILTROS_CATALOGO, precioDe, stockDe } from "@/features/catalogo/presentacion";
import { CANTIDAD_MAXIMA } from "@/features/pedidos/esquemas";
import { formatearMoneda, pluralizar } from "@/lib/formato";

// Variante "a pedido" (sin control de stock en backend): nunca se agota ni tiene tope.
const aPedido = (v) => v.controlaStock === false;
const FILTROS = ["todos", "disponibles", "sin_stock", "inactivos"];

// "Elegir del catálogo" (diseños de Yamila, 2026-11-23; antes "Agregar del catálogo", #53).
// Arriba, el producto elegido: la variante (con el stock de cada una) y la cantidad, con tope en lo que queda.
// Abajo, los otros productos: los inactivos y los sin stock se ven, pero no se pueden elegir (decisiones §5, #35).
// yaElegidas: { varianteId: cantidad } de lo que ya está en el pedido, para no pasarse del stock al sumar más.
// No es un formulario que se envía: solo agrega una fila al pedido (onAgregar).
export default function SelectorProducto({ productos, yaElegidas = {}, onAgregar }) {
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState("todos");
  const [productoId, setProductoId] = useState(null);
  const [varianteId, setVarianteId] = useState(null);
  const [cantidad, setCantidad] = useState(1);

  // Lo que se puede sumar de una variante: su stock menos lo que ya está en el pedido. A pedido: sin tope de stock.
  const quedan = (v) => (aPedido(v) ? CANTIDAD_MAXIMA : Math.max(0, v.stockDisponible - (yaElegidas[v.id] ?? 0)));
  const sePuedeElegir = (p) => esSeleccionable(p) && p.variantes.some((v) => quedan(v) > 0);

  const producto = productos.find((p) => p.id === productoId) ?? null;
  const variante = producto?.variantes.find((v) => v.id === varianteId) ?? null;
  const maximo = variante ? Math.min(quedan(variante), CANTIDAD_MAXIMA) : 0;
  const ya = variante ? (yaElegidas[variante.id] ?? 0) : 0;

  function elegir(p) {
    const opciones = p.variantes.filter((v) => quedan(v) > 0);
    setProductoId(p.id);
    setVarianteId(opciones.length === 1 ? opciones[0].id : null); // si hay una sola opción, ya queda elegida
    setCantidad(1);
  }

  const otros = productos.filter((p) => p.id !== productoId && FILTROS_CATALOGO[filtro].cumple(p) && coincideBusqueda(p, busqueda));

  let ayuda = null;
  if (variante && aPedido(variante)) ayuda = "Se hace a pedido: no tiene tope de stock.";
  else if (variante && ya > 0) ayuda = `Ya tenés ${ya} en el pedido: podés sumar hasta ${maximo} más.`;
  else if (variante) ayuda = `Podés agregar hasta ${pluralizar(maximo, "unidad", "unidades")} de esta variante.`;

  return (
    <div className="flex flex-col gap-4">
      <label htmlFor="buscar-producto" className="sr-only">
        Buscar producto
      </label>
      <CampoTexto id="buscar-producto" type="search" placeholder="Buscar prenda o código…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
      <div role="group" aria-label="Filtrar productos" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {FILTROS.map((valor) => (
          <button
            key={valor}
            type="button"
            aria-pressed={filtro === valor}
            onClick={() => setFiltro(valor)}
            className={`h-10 rounded-control px-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario ${
              filtro === valor ? "bg-primario text-white" : "bg-primario-suave hover:bg-borde"
            }`}
          >
            {FILTROS_CATALOGO[valor].etiqueta}
          </button>
        ))}
      </div>

      {/* El producto elegido: borde rosa, como en el diseño */}
      {producto && (
        <section aria-labelledby="t-elegido" className="flex flex-col gap-4 rounded-tarjeta border-2 border-acento p-4">
          <div className="flex gap-3">
            <MiniaturaProducto imagen={producto.imagen} tamano="grande" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex items-start justify-between gap-2">
                <h3 id="t-elegido" className="text-lg font-semibold">
                  {producto.nombre}
                </h3>
                <span className="shrink-0 text-xs font-semibold text-exito-texto">Activo</span>
              </div>
              <p className="text-xl font-bold tabular-nums">{variante ? formatearMoneda(variante.precio) : precioDe(producto)}</p>
              <span>
                <Insignia tono={stockDe(producto).tono} icono={stockDe(producto).icono}>
                  {stockDe(producto).texto}
                </Insignia>
              </span>
            </div>
          </div>

          {producto.tieneVariantes && (
            <fieldset className="flex flex-col gap-2 border-t border-borde pt-3">
              <legend className="sr-only">Variante</legend>
              <p aria-hidden="true" className="text-sm font-semibold">
                Variante · stock de cada una
              </p>
              <div className="flex flex-wrap gap-2">
                {producto.variantes.map((v) => {
                  const libres = quedan(v);
                  const motivo = libres > 0 ? (aPedido(v) ? "a pedido" : v.stockDisponible) : v.stockDisponible > 0 ? "ya en el pedido" : "sin stock";
                  return (
                    <label
                      key={v.id}
                      className={`inline-flex h-10 items-center rounded-control px-3 text-sm font-semibold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primario ${
                        libres > 0
                          ? "cursor-pointer border border-borde bg-superficie hover:bg-fondo has-checked:border-primario has-checked:bg-primario has-checked:text-white"
                          : "cursor-not-allowed bg-primario-suave text-texto-suave"
                      }`}
                    >
                      <input
                        type="radio"
                        name="variante"
                        value={v.id}
                        checked={varianteId === v.id}
                        disabled={libres <= 0}
                        onChange={() => {
                          setVarianteId(v.id);
                          setCantidad(1);
                        }}
                        className="sr-only"
                      />
                      {v.nombreVariante} · {motivo}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}

          {variante ? (
            <>
              {!aPedido(variante) && (
                <p className="text-sm font-semibold text-exito-texto">
                  {pluralizar(variante.stockDisponible, "disponible")}
                  {producto.tieneVariantes && ` en ${variante.nombreVariante}`}
                </p>
              )}
              <div className="flex items-center justify-between gap-4">
                <span id="t-cantidad" className="text-sm font-semibold">
                  Cantidad
                </span>
                <div role="group" aria-labelledby="t-cantidad" className="flex items-center gap-2">
                  <Boton variante="secundario" className="w-12 px-0" aria-label="Restar uno" disabled={cantidad <= 1} onClick={() => setCantidad((n) => n - 1)}>
                    <Icono nombre="menos" className="size-4" />
                  </Boton>
                  <span className="w-10 text-center text-lg font-semibold tabular-nums" aria-live="polite">
                    {cantidad}
                  </span>
                  <Boton variante="secundario" className="w-12 px-0" aria-label="Sumar uno" disabled={cantidad >= maximo} onClick={() => setCantidad((n) => n + 1)}>
                    <Icono nombre="mas" className="size-4" />
                  </Boton>
                </div>
              </div>
              <p className="text-xs text-texto-suave">{ayuda}</p>
            </>
          ) : (
            <p className="text-sm text-texto-suave">Elegí una variante para ver cuántas quedan.</p>
          )}
        </section>
      )}

      <section aria-labelledby="t-otros" className="flex flex-col gap-2">
        <h3 id="t-otros" className="font-semibold">
          {producto ? "Otros productos" : "Productos"}
        </h3>
        {otros.length === 0 ? (
          <p className="text-sm text-texto-suave">No encontramos {producto ? "otros " : ""}productos en este filtro.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {otros.map((p) => {
              const elegible = sePuedeElegir(p);
              const stock = stockDe(p);
              const unidades = pluralizar(p.stockTotal, "unidad", "unidades");
              let detalle = esAPedido(p) ? "Se hace a pedido" : p.tieneVariantes ? `${pluralizar(p.variantes.length, "variante")} · ${unidades}` : unidades;
              if (!p.activo) detalle = `${unidades} · No seleccionable`;
              else if (!elegible) detalle = p.estadoStock === "sin_stock" ? `${unidades} · No seleccionable` : "Ya está todo su stock en el pedido";
              const contenido = (
                <>
                  <MiniaturaProducto imagen={p.imagen} className={p.activo ? "" : "opacity-60"} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-semibold">{p.nombre}</span>
                    <span className="text-sm tabular-nums">{precioDe(p)}</span>
                    <span className={`text-xs ${p.activo && !elegible ? "text-error-texto" : "text-texto-suave"}`}>{detalle}</span>
                  </span>
                  {p.activo ? (
                    <Insignia tono={stock.tono} icono={stock.icono}>
                      {stock.texto}
                    </Insignia>
                  ) : (
                    <Insignia>Inactivo</Insignia>
                  )}
                </>
              );
              return (
                <li key={p.id}>
                  {elegible ? (
                    <button
                      type="button"
                      onClick={() => elegir(p)}
                      className="flex w-full items-center gap-3 rounded-control border border-borde bg-superficie p-3 text-left hover:border-primario focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario"
                    >
                      {contenido}
                    </button>
                  ) : (
                    <div className="flex items-center gap-3 rounded-control bg-fondo p-3">{contenido}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Pie fijo abajo del diálogo: lo elegido, el total y el botón */}
      <footer className="sticky bottom-0 -mx-6 -mb-6 flex flex-col gap-3 border-t border-borde bg-superficie px-6 pt-4 pb-6">
        <div className="flex items-end justify-between gap-3">
          <p className="min-w-0">
            <span className="block font-semibold">
              {variante ? pluralizar(cantidad, "unidad seleccionada", "unidades seleccionadas") : producto ? "Elegí la variante" : "Elegí un producto de la lista"}
            </span>
            {variante && (
              <span className="block truncate text-sm text-texto-suave">
                {producto.nombre}
                {producto.tieneVariantes && ` · ${variante.nombreVariante}`}
              </span>
            )}
          </p>
          <p className="shrink-0 text-2xl font-bold tabular-nums" aria-live="polite">
            {formatearMoneda(variante ? variante.precio * cantidad : 0)}
          </p>
        </div>
        <Boton anchoCompleto disabled={!variante || maximo < 1} onClick={() => onAgregar({ varianteId, cantidad })}>
          Agregar al pedido
        </Boton>
        <p className="text-center text-xs text-texto-suave">Los inactivos y sin stock no se pueden agregar.</p>
      </footer>
    </div>
  );
}
