import Icono from "@/components/atomos/Icono";

// Estado vacío (#6): ícono simple, mensaje amigable y, si hace falta, una acción.
// resto: atributos extra para la caja (ej. data-recorrido, para que la enmarque el recorrido guiado).
export default function EstadoVacio({ icono, titulo, texto, children, ...resto }) {
  return (
    <div {...resto} className="flex flex-col items-center gap-3 rounded-tarjeta border border-borde bg-superficie px-6 py-12 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-primario-suave">
        <Icono nombre={icono} className="size-7" />
      </span>
      <h2 className="text-lg font-semibold">{titulo}</h2>
      {texto && <p className="max-w-sm text-texto-suave">{texto}</p>}
      {children}
    </div>
  );
}
