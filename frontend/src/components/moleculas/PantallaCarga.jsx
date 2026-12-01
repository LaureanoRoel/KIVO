// Estado de carga a pantalla completa (mientras se verifica la sesión, #23).
export default function PantallaCarga({ mensaje = "Cargando…" }) {
  return (
    <div role="status" className="flex flex-1 flex-col items-center justify-center gap-3 p-4">
      <span className="size-8 animate-spin rounded-full border-4 border-borde border-t-primario" aria-hidden="true" />
      <p className="text-sm text-texto-suave">{mensaje}</p>
    </div>
  );
}
