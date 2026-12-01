// Interruptor (switch) Activo/Pausado (#35). Área táctil de 48px aunque el dibujo sea más chico.
export default function Interruptor({ activo, onCambiar, etiqueta, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      disabled={disabled}
      onClick={() => onCambiar(!activo)}
      className="group flex min-h-tactil min-w-tactil items-center justify-center rounded-control focus-visible:outline-2 focus-visible:outline-primario disabled:opacity-50"
    >
      <span className={`flex h-6 w-11 items-center rounded-full p-0.5 transition-colors ${activo ? "bg-primario" : "bg-borde"}`}>
        <span className={`size-5 rounded-full bg-white shadow transition-transform ${activo ? "translate-x-5" : ""}`} />
      </span>
    </button>
  );
}
