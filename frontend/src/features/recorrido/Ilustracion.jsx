import Icono from "@/components/atomos/Icono";
import Insignia from "@/components/atomos/Insignia";
import InsigniaStock from "@/features/catalogo/InsigniaStock";
import { COBRO, ESTADOS } from "@/features/pedidos/presentacion";

// Dibujitos chicos de la tarjeta del recorrido, hechos con las mismas piezas de la app (cajas de color, pastillas
// de etapa, de stock y de cobro). Así se entiende aunque la pantalla de atrás todavía esté vacía (cuenta nueva).

// Las cajas de color del Inicio, una por sección.
const SECCIONES = [
  { etiqueta: "Catálogo", icono: "catalogo", clases: "bg-acento" },
  { etiqueta: "Pedidos", icono: "pedidos", clases: "bg-rosa-claro" },
  { etiqueta: "Clientes", icono: "clientes", clases: "bg-lila" },
  { etiqueta: "Calendario", icono: "calendario", clases: "bg-menta" },
];

const ETAPAS = ["recibido", "en_preparacion", "listo", "entregado"];
const PASOS_PEDIDO = ["Cliente", "Productos", "Entrega", "Pago"];

export default function Ilustracion({ tipo }) {
  if (tipo === "secciones") {
    return (
      <ul aria-hidden="true" className="grid grid-cols-4 gap-2">
        {SECCIONES.map((seccion) => (
          <li key={seccion.etiqueta} className={`flex flex-col items-center gap-1.5 rounded-control px-1 py-2.5 text-texto ${seccion.clases}`}>
            <Icono nombre={seccion.icono} className="size-5" />
            <span className="text-[11px] font-semibold">{seccion.etiqueta}</span>
          </li>
        ))}
      </ul>
    );
  }

  if (tipo === "etapas") {
    return (
      <ol aria-label="Etapas del pedido" className="flex flex-wrap items-center gap-x-1.5 gap-y-2 text-xs font-semibold">
        {ETAPAS.map((etapa, indice) => (
          <li key={etapa} className="flex items-center gap-1.5">
            {indice > 0 && <Icono nombre="flechaDerecha" className="size-3.5 text-texto-suave" />}
            <span className={`rounded-full px-2.5 py-1 ${ESTADOS[etapa].clases}`}>{ESTADOS[etapa].etiqueta}</span>
          </li>
        ))}
      </ol>
    );
  }

  if (tipo === "stock") {
    return (
      <div className="flex flex-wrap gap-2">
        <InsigniaStock estado="disponible" unidades={12} mostrarUnidades />
        <InsigniaStock estado="stock_bajo" unidades={2} />
        <InsigniaStock estado="sin_stock" />
      </div>
    );
  }

  if (tipo === "cobro") {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Insignia tono={COBRO.pendiente.tono} icono={COBRO.pendiente.icono}>
          {COBRO.pendiente.etiqueta}
        </Insignia>
        <Icono nombre="flechaDerecha" className="size-3.5 text-texto-suave" />
        <Insignia tono={COBRO.pagado.tono} icono={COBRO.pagado.icono}>
          {COBRO.pagado.etiqueta}
        </Insignia>
      </div>
    );
  }

  if (tipo === "pasos-pedido") {
    return (
      <ol aria-label="Pasos para cargar un pedido" className="grid grid-cols-2 gap-2 text-xs font-semibold">
        {PASOS_PEDIDO.map((paso, indice) => (
          <li key={paso} className="flex items-center gap-2 rounded-control bg-fondo px-2.5 py-2">
            <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primario text-[11px] text-white">
              {indice + 1}
            </span>
            {paso}
          </li>
        ))}
      </ol>
    );
  }

  return null;
}
