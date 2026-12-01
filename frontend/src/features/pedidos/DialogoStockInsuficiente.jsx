import Link from "next/link";
import Boton, { clasesBoton } from "@/components/atomos/Boton";
import Dialogo from "@/components/organismos/Dialogo";

// Stock insuficiente al confirmar (#6): modal centrado con salida clara. Lo abren el tablero y el Inicio con los
// datos que arma useAccionesPedido: { numero, producto, variante, disponible, necesita, productoId }.
export default function DialogoStockInsuficiente({ datos, onCerrar }) {
  return (
    <Dialogo titulo="Stock insuficiente" abierto={Boolean(datos)} onCerrar={onCerrar}>
      {datos && (
        <div className="flex flex-col gap-4">
          <p>
            Te quedan <strong>{datos.disponible}</strong> unidades de{" "}
            <strong>
              {datos.producto}
              {datos.variante && ` · ${datos.variante}`}
            </strong>{" "}
            y el pedido #{datos.numero} necesita {datos.necesita}.
          </p>
          <p className="text-sm text-texto-suave">No descontamos nada: el pedido sigue en Recibido hasta que haya stock.</p>
          <div className="grid grid-cols-2 gap-3">
            <Boton variante="secundario" onClick={onCerrar}>
              Cancelar
            </Boton>
            {datos.productoId && (
              <Link href={`/catalogo/${datos.productoId}`} className={clasesBoton()}>
                Reponer stock
              </Link>
            )}
          </div>
        </div>
      )}
    </Dialogo>
  );
}
