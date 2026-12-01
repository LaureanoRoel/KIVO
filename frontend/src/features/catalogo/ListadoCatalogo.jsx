"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { clasesBoton } from "@/components/atomos/Boton";
import CampoTexto from "@/components/atomos/CampoTexto";
import Icono from "@/components/atomos/Icono";
import EstadoError from "@/components/moleculas/EstadoError";
import EstadoVacio from "@/components/moleculas/EstadoVacio";
import PantallaCarga from "@/components/moleculas/PantallaCarga";
import ContenedorPagina from "@/components/organismos/ContenedorPagina";
import Dialogo from "@/components/organismos/Dialogo";
import { useSesion } from "@/features/auth/SesionContext";
import DetalleProducto from "@/features/catalogo/DetalleProducto";
import DialogoAjusteStock from "@/features/catalogo/DialogoAjusteStock";
import { coincideBusqueda, FILTROS_CATALOGO } from "@/features/catalogo/presentacion";
import TarjetaProducto from "@/features/catalogo/TarjetaProducto";
import { formatearMoneda, pluralizar } from "@/lib/formato";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { cambiarActivo, cambiarFoto, obtenerProducto, obtenerProductos } from "@/services/catalogo";

const ORDENES = {
  recientes: { etiqueta: "Más recientes primero", ordenar: (lista) => [...lista].reverse() },
  nombre: { etiqueta: "Nombre (A-Z)", ordenar: (lista) => [...lista].sort((a, b) => a.nombre.localeCompare(b.nombre)) },
  stock: { etiqueta: "Menos stock primero", ordenar: (lista) => [...lista].sort((a, b) => a.stockTotal - b.stockTotal) },
};

// Mi catálogo (diseños de Yamila, 2026-11-23; antes #35, #37 y #38): buscador, filtros con contador, orden y la
// grilla de tarjetas, que empieza con "Agregar nuevo producto". "Consultar" abre el producto con su stock a mano.
// ?filtro=stock_bajo abre directo en ese filtro (desde el Inicio y las notificaciones).
export default function ListadoCatalogo() {
  const { emprendimientoActivo } = useSesion();
  const emprendimientoId = emprendimientoActivo.id;
  const parametros = useSearchParams();
  const guardado = parametros.get("guardado");
  const sinFoto = parametros.get("sinFoto") === "1"; // se guardó el producto, pero no la foto
  const esEscritorio = useMediaQuery("(min-width: 64rem)");

  const [resultado, setResultado] = useState({ clave: null, productos: [], error: null });
  const cambiando = useRef(new Set()); // productos con un "activo / inactivo" mandándose (#183)
  const [intento, setIntento] = useState(0);
  const clave = `${emprendimientoId}:${intento}`;
  const [filtro, setFiltro] = useState(FILTROS_CATALOGO[parametros.get("filtro")] ? parametros.get("filtro") : "todos");
  const [orden, setOrden] = useState("recientes");
  const [busqueda, setBusqueda] = useState("");
  const [aviso, setAviso] = useState(null); // { texto, tono: "exito" | "error" }, arriba de la grilla
  const [consultandoId, setConsultandoId] = useState(null); // producto abierto con "Consultar"
  const [avisoDetalle, setAvisoDetalle] = useState(null); // el mismo aviso, pero adentro de "Consultar"
  const [ajustando, setAjustando] = useState(null); // producto con el diálogo de ajuste abierto

  useEffect(() => {
    let vigente = true;
    obtenerProductos(emprendimientoId)
      .then((productos) => vigente && setResultado({ clave, productos, error: null }))
      .catch((error) => vigente && setResultado({ clave, productos: [], error: error.message }));
    return () => {
      vigente = false;
    };
  }, [emprendimientoId, clave]);

  const { productos } = resultado;
  const consultando = productos.find((p) => p.id === consultandoId) ?? null;

  const visibles = useMemo(
    () => ORDENES[orden].ordenar(productos.filter((p) => FILTROS_CATALOGO[filtro].cumple(p) && coincideBusqueda(p, busqueda))),
    [productos, filtro, orden, busqueda],
  );

  // El resultado de una acción va arriba de la grilla y, si "Consultar" está abierto, también adentro del diálogo.
  function avisar(nuevo) {
    setAviso(nuevo);
    setAvisoDetalle(nuevo);
  }

  function consultar(producto) {
    setAvisoDetalle(null);
    setConsultandoId(producto?.id ?? null);
  }

  // Cambio optimista: se ve al instante y, si falla, se vuelve atrás con un aviso.
  async function alCambiarActivo(producto, activo) {
    // Mientras se guarda un cambio del mismo producto, otro toque no manda nada (#183): dos pedidos cruzados
    // (desactivar y activar) podían llegar en otro orden y dejar el producto distinto de lo que se ve.
    if (cambiando.current.has(producto.id)) return;
    cambiando.current.add(producto.id);
    const actualizar = (valor) =>
      setResultado((anterior) => ({
        ...anterior,
        productos: anterior.productos.map((p) => (p.id === producto.id ? { ...p, activo: valor } : p)),
      }));
    actualizar(activo);
    try {
      await cambiarActivo(emprendimientoId, producto.id, activo);
      avisar({
        tono: "exito",
        texto: activo ? `“${producto.nombre}” está activo otra vez.` : `Desactivamos “${producto.nombre}”. No va a aparecer para armar pedidos.`,
      });
    } catch (error) {
      actualizar(!activo);
      avisar({ tono: "error", texto: error.message });
    } finally {
      cambiando.current.delete(producto.id);
    }
  }

  // Foto cargada, cambiada o quitada desde la tarjeta o desde "Consultar". Si falla, el error vuelve a la foto
  // (FotoEditable lo muestra debajo); si sale bien, se ve al instante y se avisa.
  async function alCambiarFoto(producto, archivo) {
    const actualizado = await cambiarFoto(emprendimientoId, producto.id, archivo);
    setResultado((anterior) => ({ ...anterior, productos: anterior.productos.map((p) => (p.id === actualizado.id ? actualizado : p)) }));
    avisar({ tono: "exito", texto: archivo ? `Guardamos la foto de “${producto.nombre}”.` : `Quitamos la foto de “${producto.nombre}”.` });
  }

  // Después de un ajuste de stock (#93): se trae el producto de nuevo para ver el stock y la alerta al día.
  async function alAjustarStock({ productoId, tono, mensaje }) {
    setAjustando(null);
    avisar({ tono, texto: mensaje });
    await refrescarProducto(productoId);
  }

  // Contador de "Consultar" (UI Kit): el resultado se ve adentro del diálogo.
  async function alGuardarStockRapido(productoId, mensaje) {
    setAvisoDetalle({ tono: "exito", texto: `Listo. ${mensaje}` });
    await refrescarProducto(productoId);
  }

  // Trae de nuevo un producto para ver su stock y su alerta al día.
  async function refrescarProducto(productoId) {
    try {
      const actualizado = await obtenerProducto(emprendimientoId, productoId);
      setResultado((anterior) => ({
        ...anterior,
        productos: anterior.productos.map((p) => (p.id === productoId && actualizado ? actualizado : p)),
      }));
    } catch {
      setIntento((n) => n + 1); // si no se pudo traer solo ese, se recarga el catálogo entero
    }
  }

  if (resultado.clave !== clave) return <PantallaCarga mensaje="Cargando tu catálogo…" />;
  if (resultado.error) {
    return (
      <ContenedorPagina>
        <div className="lg:col-span-8">
          <EstadoError mensaje={resultado.error} onReintentar={() => setIntento((n) => n + 1)} />
        </div>
      </ContenedorPagina>
    );
  }

  const unidades = productos.reduce((suma, p) => suma + p.stockTotal, 0);
  const valorInventario = productos.reduce(
    (suma, p) => suma + p.variantes.reduce((s, v) => s + (v.controlaStock === false ? 0 : v.precio * v.stockDisponible), 0),
    0,
  );
  // "Stock bajo" solo aparece si hay productos en rojo (o si se llegó con ?filtro=stock_bajo).
  const filtrosVisibles = Object.entries(FILTROS_CATALOGO).filter(([valor, f]) => !f.soloSiHay || filtro === valor || productos.some(f.cumple));

  return (
    <ContenedorPagina>
      <header className="flex flex-col gap-4 lg:col-span-12 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-titulo">Mi catálogo</h1>
          <p className="text-texto-suave">Creá, consultá y editá tus productos. Mantené tu stock al día.</p>
        </div>
        {productos.length > 0 && (
          <div className="lg:w-80">
            <label htmlFor="buscar" className="sr-only">
              Buscar producto
            </label>
            <CampoTexto
              id="buscar"
              type="search"
              placeholder="Buscar producto, prenda o código…"
              value={busqueda}
              onChange={(evento) => setBusqueda(evento.target.value)}
            />
          </div>
        )}
      </header>

      {(aviso || guardado) && (
        <p
          role="status"
          className={`rounded-control p-3 text-sm lg:col-span-12 ${
            aviso?.tono === "error" ? "bg-error-suave text-error-texto" : !aviso && sinFoto ? "bg-alerta-suave text-alerta-texto" : "bg-exito-suave text-exito-texto"
          }`}
        >
          {aviso?.texto ??
            (sinFoto
              ? `Guardamos “${guardado}”, pero sin la foto: todavía no se puede guardar.`
              : `¡Listo! Guardamos “${guardado}”.`)}
        </p>
      )}

      {productos.length === 0 ? (
        <div className="lg:col-span-8" data-recorrido="crear-producto">
          <EstadoVacio icono="catalogo" titulo="Tu vitrina está vacía." texto="Cargá tu primer producto para empezar a armar pedidos.">
            <Link href="/catalogo/nuevo" className={clasesBoton({ variante: "acento" })}>
              <Icono nombre="mas" className="size-4" />
              Agregar producto base
            </Link>
          </EstadoVacio>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3 lg:col-span-12 lg:flex-row lg:items-center lg:justify-between">
            {/* Filtros rápidos con contador (diseño de Yamila: "Todos · 5") */}
            <div role="group" aria-label="Filtrar productos" className="flex flex-wrap gap-2">
              {filtrosVisibles.map(([valor, { etiqueta, cumple }]) => (
                <button
                  key={valor}
                  type="button"
                  aria-pressed={filtro === valor}
                  onClick={() => setFiltro(valor)}
                  className={`h-12 rounded-control px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario ${
                    filtro === valor ? "bg-primario text-white" : "border border-borde bg-superficie hover:bg-fondo"
                  }`}
                >
                  {etiqueta} · {productos.filter(cumple).length}
                </button>
              ))}
            </div>
            <label htmlFor="orden" className="sr-only">
              Ordenar
            </label>
            <select
              id="orden"
              value={orden}
              onChange={(evento) => setOrden(evento.target.value)}
              className="h-12 rounded-control border border-borde bg-superficie px-3 text-sm focus-visible:outline-2 focus-visible:outline-primario lg:w-60"
            >
              {Object.entries(ORDENES).map(([valor, { etiqueta }]) => (
                <option key={valor} value={valor}>
                  {etiqueta}
                </option>
              ))}
            </select>
          </div>

          {visibles.length === 0 && (
            <p role="status" className="text-sm text-texto-suave lg:col-span-12">
              No encontramos productos{busqueda.trim() && ` con “${busqueda.trim()}”`} en este filtro. Probá con otra búsqueda.
            </p>
          )}

          <section aria-labelledby="t-productos" className="lg:col-span-12">
            <h2 id="t-productos" className="sr-only">
              Productos
            </h2>
            <ul className="grid grid-cols-1 gap-4 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
              {/* Primera tarjeta: crear un producto (rosa, con texto oscuro). En el celular va más baja, con el
                  ícono al costado del texto, para que los productos se vean sin tanto scroll. */}
              <li
                data-recorrido="crear-producto"
                className="flex flex-wrap items-center gap-3 rounded-tarjeta bg-acento p-4 text-texto lg:min-h-72 lg:flex-col lg:flex-nowrap lg:justify-center lg:gap-2 lg:p-5 lg:text-center"
              >
                <Icono nombre="mas" className="size-6 shrink-0 lg:size-8" />
                <div className="min-w-0 flex-1 lg:flex-none">
                  <p className="font-semibold lg:text-lg">Agregar nuevo producto</p>
                  <p className="text-sm">Nombre, fotos, precio y stock.</p>
                </div>
                <Link
                  href="/catalogo/nuevo"
                  className="inline-flex h-12 w-full items-center justify-center rounded-control bg-superficie px-4 text-sm font-semibold text-texto hover:bg-fondo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario lg:mt-2 lg:max-w-56"
                >
                  Crear producto
                </Link>
              </li>
              {visibles.map((producto) => (
                <TarjetaProducto key={producto.id} producto={producto} onConsultar={consultar} onCambiarActivo={alCambiarActivo} onCambiarFoto={alCambiarFoto} />
              ))}
            </ul>
          </section>

          <footer className="flex flex-col gap-1 text-sm lg:col-span-12">
            <p className="font-semibold">
              {pluralizar(productos.length, "producto")} · {pluralizar(unidades, "unidad", "unidades")} en inventario
            </p>
            <p className="text-texto-suave">
              Valor del inventario: {formatearMoneda(valorInventario)} (precio × stock). Los productos inactivos y sin stock no se pueden agregar a un
              pedido.
            </p>
          </footer>
        </>
      )}

      <Dialogo titulo={consultando?.nombre ?? "Producto"} variante={esEscritorio ? "amplio" : "inferior"} abierto={Boolean(consultando)} onCerrar={() => consultar(null)}>
        {consultando && (
          <DetalleProducto
            producto={consultando}
            emprendimientoId={emprendimientoId}
            aviso={avisoDetalle}
            onStockGuardado={alGuardarStockRapido}
            onError={(mensaje) => setAvisoDetalle({ tono: "error", texto: mensaje })}
            onAjustarStock={setAjustando}
            onCambiarActivo={alCambiarActivo}
            onCambiarFoto={alCambiarFoto}
          />
        )}
      </Dialogo>

      <DialogoAjusteStock emprendimientoId={emprendimientoId} producto={ajustando} onCerrar={() => setAjustando(null)} onAjustado={alAjustarStock} />
    </ContenedorPagina>
  );
}
