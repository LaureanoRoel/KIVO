import Insignia from "@/components/atomos/Insignia";
import { COBRO, ESTADOS, ORIGENES } from "@/features/pedidos/presentacion";

export function InsigniaEstado({ estado }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${ESTADOS[estado].clases}`}>
      {ESTADOS[estado].etiqueta}
    </span>
  );
}

// Pagado (verde, con tilde) / Pago pendiente (ámbar, con reloj) (#55, UI Kit).
export function InsigniaCobro({ estadoCobro }) {
  const { tono, icono, etiqueta } = COBRO[estadoCobro];
  return (
    <Insignia tono={tono} icono={icono}>
      {etiqueta}
    </Insignia>
  );
}

// Canal de origen (#71, UI Kit): WhatsApp en verde, el resto en gris.
export function InsigniaOrigen({ origen }) {
  const { etiqueta, icono, tono } = ORIGENES[origen];
  return (
    <Insignia tono={tono} icono={icono}>
      {etiqueta}
    </Insignia>
  );
}
