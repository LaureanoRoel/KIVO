import Link from "next/link";
import Icono from "@/components/atomos/Icono";

const PASOS = [
  { titulo: "1. Datos del emprendimiento" },
  { titulo: "2. Tus emprendimientos (hasta 3) y WhatsApp" },
  { titulo: "3. Primeros productos y stock", href: "/catalogo/nuevo" },
];

const ESTADOS = {
  completado: { etiqueta: "Completado", clases: "bg-exito-suave text-exito-texto", circulo: "border-exito" },
  actual: { etiqueta: "Paso actual", clases: "bg-primario text-white", circulo: "border-white/70" },
  pendiente: { etiqueta: "Paso pendiente", clases: "border border-borde bg-fondo text-texto-suave", circulo: "border-texto-suave/60" },
};

// Los 3 pasos de "Configuración inicial" (mapping desktop): verde lo hecho, carbón el paso actual y gris lo que
// falta. pasoActual: 0 (todavía no hay emprendimiento) o 1 (ya hay al menos uno). El paso 3 lleva a cargar el
// primer producto, cuando ya se puede.
export default function PasosConfiguracion({ pasoActual }) {
  return (
    <ol aria-label="Pasos de la configuración" className="grid gap-3 lg:grid-cols-3">
      {PASOS.map((paso, indice) => {
        const estado = indice < pasoActual ? "completado" : indice === pasoActual ? "actual" : "pendiente";
        const { etiqueta, clases, circulo } = ESTADOS[estado];
        const contenido = (
          <>
            <span className={`flex size-9 shrink-0 items-center justify-center rounded-full border text-sm font-semibold ${circulo}`}>
              {estado === "completado" ? <Icono nombre="check" className="size-4" /> : indice + 1}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="text-xs">{etiqueta}</span>
              <span className="font-semibold">{paso.titulo}</span>
            </span>
          </>
        );
        const puedeIr = paso.href && estado === "pendiente" && pasoActual > 0;
        return (
          <li key={paso.titulo} aria-current={estado === "actual" ? "step" : undefined}>
            {puedeIr ? (
              <Link
                href={paso.href}
                className={`flex h-full min-h-20 items-center gap-4 rounded-tarjeta p-5 hover:border-texto-suave focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario ${clases}`}
              >
                {contenido}
              </Link>
            ) : (
              <div className={`flex h-full min-h-20 items-center gap-4 rounded-tarjeta p-5 ${clases}`}>{contenido}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
