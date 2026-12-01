import Boton from "@/components/atomos/Boton";
import Icono from "@/components/atomos/Icono";

// Cuando una pantalla no pudo cargar sus datos: mensaje amable + salida clara (#6: guiar, no culpar).
export default function EstadoError({ mensaje, onReintentar }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-tarjeta border border-borde bg-superficie px-6 py-12 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-error-suave text-error-texto">
        <Icono nombre="alerta" className="size-7" />
      </span>
      <h2 className="text-lg font-semibold">No pudimos cargar esta información</h2>
      <p className="max-w-sm text-texto-suave">{mensaje}</p>
      {onReintentar && (
        <Boton variante="secundario" onClick={onReintentar}>
          Reintentar
        </Boton>
      )}
    </div>
  );
}
