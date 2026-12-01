import Icono from "@/components/atomos/Icono";

// Insignia / badge del UI Kit (#125): píldora con fondo suave, texto oscuro y, opcional, un ícono a la izquierda.
const tonos = {
  neutro: "bg-primario-suave text-texto",
  exito: "bg-exito-suave text-exito-texto",
  alerta: "bg-alerta-suave text-alerta-texto",
  error: "bg-error-suave text-error-texto",
};

// ajustable: el texto puede pasar a dos renglones si no entra (tarjetas angostas del Inicio, #132).
export default function Insignia({ tono = "neutro", icono, ajustable = false, children }) {
  return (
    <span
      className={`inline-flex max-w-full items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${ajustable ? "" : "whitespace-nowrap"} ${tonos[tono]}`}
    >
      {icono && <Icono nombre={icono} className="size-3.5" />}
      {children}
    </span>
  );
}
