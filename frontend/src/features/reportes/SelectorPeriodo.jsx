import Icono from "@/components/atomos/Icono";
import { PERIODOS } from "@/services/dashboard";

const diaYMes = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short" });
const soloMes = new Intl.DateTimeFormat("es-AR", { month: "long" });
const sinPunto = (texto) => texto.replace(".", "");

// "Hoy · 11 nov", "Esta semana · 9 al 15 nov", "Este mes · noviembre".
function textoOpcion(periodo, ahora) {
  if (periodo === "hoy") return `Hoy · ${sinPunto(diaYMes.format(ahora))}`;
  if (periodo === "semana") {
    const lunes = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - ((ahora.getDay() + 6) % 7));
    const domingo = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 6);
    return `Esta semana · ${lunes.getDate()} al ${sinPunto(diaYMes.format(domingo))}`;
  }
  return `Este mes · ${soloMes.format(ahora)}`;
}

// Período de Reportes (mapping desktop #133: "📅 Hoy · 30 oct ⌄"): cambia todos los números de la pantalla a la
// vez. Es un <select> nativo con otra cara (appearance-none + ícono de calendario y flecha encima): así funciona
// con teclado, lector de pantalla y la ruedita del celular sin programar nada extra.
export default function SelectorPeriodo({ periodo, onCambiar, className = "" }) {
  const ahora = new Date();
  return (
    <label className={`relative flex items-center ${className}`}>
      <span className="sr-only">Período</span>
      <Icono nombre="calendario" className="pointer-events-none absolute left-4 size-4 text-texto-suave" />
      <select
        value={periodo}
        onChange={(evento) => onCambiar(evento.target.value)}
        className="h-12 w-full cursor-pointer appearance-none rounded-control border border-borde bg-superficie pr-10 pl-11 text-sm font-medium hover:bg-fondo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario"
      >
        {Object.keys(PERIODOS).map((valor) => (
          <option key={valor} value={valor}>
            {textoOpcion(valor, ahora)}
          </option>
        ))}
      </select>
      <Icono nombre="chevronAbajo" className="pointer-events-none absolute right-4 size-4 text-texto-suave" />
    </label>
  );
}
