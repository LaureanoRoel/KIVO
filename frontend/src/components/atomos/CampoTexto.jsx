// Input base con sus estados: reposo, foco y error (docs/decisiones.md §9).
// Con `multilinea` se dibuja un <textarea> con el mismo estilo.
// En React 19 `ref` llega como prop común, así que React Hook Form puede usarlo sin forwardRef.
export default function CampoTexto({ conError = false, multilinea = false, className = "", ...props }) {
  const Elemento = multilinea ? "textarea" : "input";
  return (
    <Elemento
      aria-invalid={conError || undefined}
      className={`min-h-tactil w-full rounded-control border bg-superficie px-4 text-base text-texto placeholder:text-texto-suave focus-visible:outline-2 focus-visible:outline-offset-0 disabled:bg-fondo disabled:text-texto-suave ${multilinea ? "py-3" : ""} ${conError ? "border-error focus-visible:outline-error" : "border-borde focus-visible:outline-primario"} ${className}`}
      {...props}
    />
  );
}
