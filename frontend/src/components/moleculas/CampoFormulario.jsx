import CampoTexto from "@/components/atomos/CampoTexto";

// Etiqueta + input + microtexto (ayuda o error). El error reemplaza a la ayuda.
export default function CampoFormulario({ id, etiqueta, ayuda, error, ...props }) {
  const idMensaje = `${id}-mensaje`;
  const mensaje = error ?? ayuda;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-texto">
        {etiqueta}
      </label>
      <CampoTexto id={id} conError={Boolean(error)} aria-describedby={mensaje ? idMensaje : undefined} {...props} />
      {mensaje && (
        <p id={idMensaje} className={`text-xs ${error ? "text-error" : "text-texto-suave"}`}>
          {mensaje}
        </p>
      )}
    </div>
  );
}
