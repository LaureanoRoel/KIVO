import Boton from "@/components/atomos/Boton";
import Dialogo from "@/components/organismos/Dialogo";

// Confirmación antes de una acción que mueve plata o no tiene vuelta atrás (pedido de Laureano, 2026-11-21: "al ser
// algo donde se maneja dinero, lo importante es que no se equivoque"). Dos botones claros: volver (sin tocar nada)
// y confirmar, que dice exactamente qué va a pasar. variante "peligro" para lo que deshace algo (rojo).
export default function DialogoConfirmar({ abierto, titulo, textoConfirmar, variante = "primario", onConfirmar, onCerrar, children }) {
  return (
    <Dialogo titulo={titulo} abierto={abierto} onCerrar={onCerrar}>
      {abierto && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">{children}</div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Boton variante="secundario" onClick={onCerrar}>
              Volver
            </Boton>
            <Boton variante={variante} onClick={onConfirmar}>
              {textoConfirmar}
            </Boton>
          </div>
        </div>
      )}
    </Dialogo>
  );
}
