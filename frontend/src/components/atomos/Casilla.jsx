// Checkbox con su texto. Toda la fila es clickeable y mide al menos 48px (Ley de Fitts).
// Para elegir UNA opción entre varias se usa radio; para varias a la vez, checkbox (#53).
export default function Casilla({ etiqueta, className = "", ...props }) {
  return (
    <label
      className={`flex min-h-tactil cursor-pointer items-center gap-3 rounded-control border border-borde bg-superficie px-4 has-checked:border-primario has-focus-visible:outline-2 has-focus-visible:outline-primario ${className}`}
    >
      <input type="checkbox" className="size-5 accent-primario" {...props} />
      <span className="text-sm">{etiqueta}</span>
    </label>
  );
}
