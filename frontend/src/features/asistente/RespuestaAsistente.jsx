import Link from "next/link";
import Icono from "@/components/atomos/Icono";
import Insignia from "@/components/atomos/Insignia";
import TextoConFormato from "@/features/asistente/TextoConFormato";
import { resumirPedidos, textoClientes, textoItems, textoPedidos, textoProductos } from "@/features/asistente/resumen";
import InsigniaStock from "@/features/catalogo/InsigniaStock";
import { COBRO, ESTADOS } from "@/features/pedidos/presentacion";
import { formatearMoneda, pluralizar } from "@/lib/formato";
import { estadoDeStock } from "@/services/catalogo-comun";

// Cuántas filas se muestran de cada lista: el resto está a un toque, en su pantalla.
const MOSTRAR = 5;
const lista = "flex flex-col divide-y divide-borde overflow-hidden rounded-xl border border-borde bg-superficie";
const enlace =
  "inline-flex min-h-tactil items-center gap-1 self-start rounded-control text-sm font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-primario";

function VerMas({ cantidad, href, children }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4">
      {cantidad > MOSTRAR && <p className="text-sm text-texto-suave">Y {pluralizar(cantidad - MOSTRAR, "más", "más")}.</p>}
      <Link href={href} className={enlace}>
        {children}
        <Icono nombre="flechaDerecha" className="size-4" />
      </Link>
    </div>
  );
}

function Productos({ productos }) {
  return (
    <div className="flex flex-col gap-3">
      <p>{textoProductos(productos)}</p>
      {productos.length > 0 && (
        <ul aria-label="Productos" className={lista}>
          {productos.slice(0, MOSTRAR).map((producto) => (
            <li key={producto.id} className="flex flex-col gap-1.5 px-3 py-2.5">
              <p className="font-semibold">{producto.nombre}</p>
              <ul className="flex flex-col gap-1">
                {producto.variantes.map((variante) => (
                  <li key={variante.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span>
                      {producto.tieneVariantes && `${variante.nombreVariante} · `}
                      {formatearMoneda(variante.precio)}
                    </span>
                    <InsigniaStock
                      estado={estadoDeStock(variante.stockDisponible, variante.stockMinimo, variante.controlaStock)}
                      unidades={variante.stockDisponible}
                      aPedido={variante.controlaStock === false}
                      mostrarUnidades
                    />
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      <VerMas cantidad={productos.length} href="/catalogo">
        Ver Mi catálogo
      </VerMas>
    </div>
  );
}

function Clientes({ clientes }) {
  return (
    <div className="flex flex-col gap-3">
      <p>{textoClientes(clientes)}</p>
      {clientes.length > 0 && (
        <ul aria-label="Clientes" className={lista}>
          {clientes.slice(0, MOSTRAR).map((cliente) => (
            <li key={cliente.id} className="flex flex-col gap-0.5 px-3 py-2.5">
              <p className="font-semibold">{cliente.nombre}</p>
              <p className="text-sm text-texto-suave">
                {[cliente.telefono, cliente.direccion].filter(Boolean).join(" · ") || "Sin datos de contacto"}
              </p>
              {cliente.notas && <p className="line-clamp-2 text-sm text-texto-suave">{cliente.notas}</p>}
            </li>
          ))}
        </ul>
      )}
      <VerMas cantidad={clientes.length} href="/clientes">
        Ver Clientes
      </VerMas>
    </div>
  );
}

// Pedidos: además de la lista, lo que se puede sacar de ellos: cuánto falta cobrar y qué producto salió más.
function Pedidos({ pedidos }) {
  const { porEtapa, porCobrar, masVendido } = resumirPedidos(pedidos);
  return (
    <div className="flex flex-col gap-3">
      <p>{textoPedidos(pedidos, porEtapa)}</p>
      {pedidos.length > 0 && (
        <>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-xl bg-cobro-pendiente px-3 py-2.5">
              <p className="text-xs text-texto-suave">Por cobrar</p>
              <p className="text-lg font-semibold tabular-nums">{formatearMoneda(porCobrar.monto)}</p>
              <p className="text-xs text-texto-suave">{porCobrar.cantidad ? `En ${pluralizar(porCobrar.cantidad, "pedido")}` : "Está todo cobrado"}</p>
            </div>
            {masVendido && (
              <div className="rounded-xl bg-lila px-3 py-2.5">
                <p className="text-xs text-lila-texto">Lo que más salió</p>
                <p className="font-semibold">{masVendido.producto}</p>
                <p className="text-xs text-lila-texto">{pluralizar(masVendido.unidades, "unidad", "unidades")} en estos pedidos</p>
              </div>
            )}
          </div>
          <ul aria-label="Pedidos" className={lista}>
            {pedidos.slice(0, MOSTRAR).map((pedido) => (
              <li key={pedido.id}>
                {/* Dos renglones: número, cliente y total arriba; productos, etapa y cobro abajo (entra en el celular) */}
                <Link
                  href={`/pedidos?pedido=${pedido.id}`}
                  className="flex flex-col gap-1 px-3 py-2.5 hover:bg-fondo focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primario"
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate">
                      <span className="font-semibold">#{pedido.numero}</span> · {pedido.cliente?.nombre ?? "Sin cliente"}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums">{formatearMoneda(pedido.total)}</span>
                  </span>
                  <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <span className="min-w-0 truncate text-xs text-texto-suave">{textoItems(pedido.items)}</span>
                    <span className="flex shrink-0 gap-1">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ESTADOS[pedido.estado].clases}`}>{ESTADOS[pedido.estado].etiqueta}</span>
                      <Insignia tono={COBRO[pedido.estadoCobro].tono}>{COBRO[pedido.estadoCobro].etiqueta}</Insignia>
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="flex flex-wrap gap-x-4">
        <VerMas cantidad={pedidos.length} href="/pedidos">
          Ver pedidos
        </VerMas>
        {porCobrar.cantidad > 0 && (
          <Link href="/pedidos?cobro=pendiente" className={enlace}>
            Ver los pendientes de cobro
            <Icono nombre="flechaDerecha" className="size-4" />
          </Link>
        )}
      </div>
    </div>
  );
}

// Una respuesta del asistente: un texto (con formato) o, si consultó datos, una tarjeta por consulta. De una
// herramienta que el front todavía no conoce se muestra el texto que arma backend.
export default function RespuestaAsistente({ respuesta }) {
  if (respuesta.tipo === "mensaje") return <TextoConFormato texto={respuesta.texto || "No pude armar una respuesta. Probá preguntándolo de otra forma."} />;
  return (
    <div className="flex flex-col gap-5">
      {respuesta.resultados.map((resultado, indice) => {
        if (resultado.productos) return <Productos key={indice} productos={resultado.productos} />;
        if (resultado.clientes) return <Clientes key={indice} clientes={resultado.clientes} />;
        if (resultado.pedidos) return <Pedidos key={indice} pedidos={resultado.pedidos} />;
        return <TextoConFormato key={indice} texto={resultado.texto || "No encontré datos para mostrarte."} />;
      })}
    </div>
  );
}
