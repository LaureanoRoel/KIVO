import Link from "next/link";
import Insignia from "@/components/atomos/Insignia";
import { ORIGENES } from "@/features/pedidos/presentacion";
import { PERIODOS } from "@/services/dashboard";
import { formatearMoneda, pluralizar } from "@/lib/formato";

const TITULO_PEDIDOS = { hoy: "Pedidos del día", semana: "Pedidos de la semana", mes: "Pedidos del mes" };
const clasesTarjeta = "flex min-w-0 flex-col items-start gap-3 rounded-tarjeta border border-borde bg-superficie p-5 lg:p-6";
const clasesLink = "transition-colors hover:border-texto-suave focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario";

// Tarjeta del Bento; con href, toda la tarjeta lleva a donde se sigue (pedidos o cobros pendientes).
function Tarjeta({ titulo, href, children }) {
  const contenido = (
    <>
      <h2 className="text-lg font-semibold">{titulo}</h2>
      {children}
    </>
  );
  if (!href) return <section className={clasesTarjeta}>{contenido}</section>;
  return (
    <Link href={href} className={`${clasesTarjeta} ${clasesLink}`}>
      {contenido}
    </Link>
  );
}

const primeraMayuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);
const diaSemana = new Intl.DateTimeFormat("es-AR", { weekday: "short" });

// "10 h" (hoy, de a 2 horas), "Lun" (semana) o "14" (mes).
function etiquetaFranja(desde, periodo) {
  const fecha = new Date(desde);
  if (periodo === "hoy") return `${fecha.getHours()} h`;
  if (periodo === "semana") return primeraMayuscula(diaSemana.format(fecha).replace(".", ""));
  return String(fecha.getDate());
}

// Barras chicas de "Ventas totales" (diseño #133): una sola serie, así que van todas en carbón; una franja sin
// ventas queda como una rayita gris para que se vea el hueco. Sin ejes: los montos se leen en el gráfico grande.
// Para lectores de pantalla, el mismo dato va escrito (sr-only).
function BarrasChicas({ franjas, periodo }) {
  const maximo = Math.max(0, ...franjas.map((franja) => franja.total));
  const cadaCuantas = Math.ceil(franjas.length / 8); // etiquetas: 8 como máximo (hoy entran todas: de 10 a 22 h)
  const conVentas = franjas.filter((franja) => franja.total > 0);
  const resumen = conVentas.map((franja) => `${etiquetaFranja(franja.desde, periodo)}: ${formatearMoneda(franja.total)}`).join(", ");
  return (
    <div className="w-full">
      <p className="sr-only">{resumen ? `Ventas por ${periodo === "hoy" ? "franja horaria" : "día"}: ${resumen}.` : "Todavía no hay ventas en el período."}</p>
      {/* La altura va en style: Tailwind no puede generar una clase por cada valor posible */}
      <div className="flex h-9 items-end gap-1" aria-hidden="true">
        {franjas.map((franja) => (
          <span
            key={franja.desde}
            className={`flex-1 rounded-t-[3px] ${franja.total > 0 ? "bg-grafico-fuerte" : "bg-borde"}`}
            style={{ height: franja.total > 0 ? `${Math.max(12, (franja.total / maximo) * 100)}%` : "2px" }}
          />
        ))}
      </div>
      <div className="flex gap-1 pt-1" aria-hidden="true">
        {franjas.map((franja, i) => (
          <span key={franja.desde} className="flex-1 text-center text-[11px] whitespace-nowrap text-texto-suave tabular-nums">
            {i % cadaCuantas === 0 ? etiquetaFranja(franja.desde, periodo) : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

// "+12% respecto de ayer" en verde, en rojo si bajó, o gris si no hay con qué comparar.
function PastillaVariacion({ variacion, periodo }) {
  if (variacion === null) return <Insignia>Sin ventas antes para comparar</Insignia>;
  const signo = variacion > 0 ? "+" : variacion < 0 ? "−" : "";
  const tono = variacion > 0 ? "exito" : variacion < 0 ? "error" : "neutro";
  return (
    <Insignia tono={tono} ajustable>
      {signo}
      {Math.abs(variacion)}% {PERIODOS[periodo].comparacion}
    </Insignia>
  );
}

// Barra partida en dos (8 px, con 2 px de aire): el ancho de cada parte va en style. Una parte en cero no se dibuja.
function BarraPartida({ partes, etiqueta }) {
  const total = partes.reduce((suma, parte) => suma + parte.valor, 0);
  if (!total) return null;
  return (
    <span role="img" aria-label={etiqueta} className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full">
      {partes
        .filter((parte) => parte.valor > 0)
        .map((parte) => (
          <span key={parte.clave} className={`h-full ${parte.color}`} style={{ width: `${(parte.valor / total) * 100}%` }} />
        ))}
    </span>
  );
}

// Las 3 tarjetas de Reportes (mapping desktop #133): ventas, pedidos y cobros del período elegido.
// El stock bajo ya no es una tarjeta: está abajo, en "Necesitan reposición", con su pastilla "N críticas".
export default function TarjetasReporte({ reporte, className = "" }) {
  const { periodo, ventas, pedidos, cobros } = reporte;
  const totalCobros = cobros.pagado.total + cobros.pendiente.total;
  const porcentajePagado = totalCobros ? Math.round((cobros.pagado.total / totalCobros) * 100) : 0;

  return (
    <div className={`grid gap-4 lg:grid-cols-3 lg:gap-6 ${className}`}>
      <Tarjeta titulo="Ventas totales">
        <p className="flex w-full items-baseline justify-between gap-2">
          <span className="text-3xl font-bold tabular-nums">{formatearMoneda(ventas.total)}</span>
          <span className="text-sm text-texto-suave">{PERIODOS[periodo].etiqueta}</span>
        </p>
        <PastillaVariacion variacion={ventas.variacion} periodo={periodo} />
        <BarrasChicas franjas={ventas.franjas} periodo={periodo} />
      </Tarjeta>

      <Tarjeta titulo={TITULO_PEDIDOS[periodo]} href="/pedidos">
        <p className="flex items-baseline gap-2">
          <span className="text-3xl font-bold tabular-nums">{pedidos.total}</span>
          <span className="text-texto-suave">{pedidos.total === 1 ? "pedido" : "pedidos"}</span>
        </p>
        <BarraPartida
          etiqueta={`${pedidos.enCurso} por entregar y ${pedidos.entregados} entregados`}
          partes={[
            { clave: "enCurso", valor: pedidos.enCurso, color: "bg-grafico-fuerte" },
            { clave: "entregados", valor: pedidos.entregados, color: "bg-grafico-suave" },
          ]}
        />
        <span className="text-sm text-texto-suave">
          {pedidos.enCurso} por entregar · {pluralizar(pedidos.entregados, "entregado")}
        </span>
        {pedidos.porOrigen.length > 0 && (
          <ul aria-label="Pedidos por canal" className="flex flex-wrap gap-2">
            {pedidos.porOrigen.map(({ origen, cantidad }) => {
              const canal = ORIGENES[origen] ?? { etiqueta: origen, icono: "pedidos", tono: "neutro" };
              return (
                <li key={origen}>
                  <Insignia tono={canal.tono} icono={canal.icono}>
                    {canal.etiqueta} ({cantidad})
                  </Insignia>
                </li>
              );
            })}
          </ul>
        )}
      </Tarjeta>

      <Tarjeta titulo="Estado de cobros" href="/pedidos?cobro=pendiente">
        {/* En el celular, uno abajo del otro: lado a lado, "Pago pendiente (3)" no entra en 360 px */}
        <div className="grid w-full gap-3 sm:grid-cols-2">
          <span className="flex min-w-0 flex-col items-start gap-1.5">
            <span className="text-2xl font-bold tabular-nums">{formatearMoneda(cobros.pagado.total)}</span>
            <Insignia tono="exito" icono="check">
              Pagado ({cobros.pagado.cantidad})
            </Insignia>
          </span>
          <span className="flex min-w-0 flex-col items-start gap-1.5">
            <span className="text-2xl font-bold tabular-nums">{formatearMoneda(cobros.pendiente.total)}</span>
            <Insignia tono="alerta" icono="reloj">
              Pago pendiente ({cobros.pendiente.cantidad})
            </Insignia>
          </span>
        </div>
        {totalCobros > 0 ? (
          <>
            <BarraPartida
              etiqueta={`${porcentajePagado}% pagado y ${100 - porcentajePagado}% pendiente`}
              partes={[
                { clave: "pagado", valor: cobros.pagado.total, color: "bg-grafico-pagado" },
                { clave: "pendiente", valor: cobros.pendiente.total, color: "bg-grafico-pendiente" },
              ]}
            />
            <span className="flex w-full justify-between gap-2 text-sm text-texto-suave">
              <span>{porcentajePagado}% pagado</span>
              <span>{100 - porcentajePagado}% pendiente</span>
            </span>
          </>
        ) : (
          <span className="text-sm text-texto-suave">Todavía no hay ventas en el período.</span>
        )}
      </Tarjeta>
    </div>
  );
}
