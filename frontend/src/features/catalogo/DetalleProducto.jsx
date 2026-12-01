import Link from "next/link";
import Boton, { clasesBoton } from "@/components/atomos/Boton";
import Icono from "@/components/atomos/Icono";
import Insignia from "@/components/atomos/Insignia";
import ControlStockRapido from "@/features/catalogo/ControlStockRapido";
import FotoEditable from "@/features/catalogo/FotoEditable";
import InsigniaStock from "@/features/catalogo/InsigniaStock";
import { precioDe, stockDe } from "@/features/catalogo/presentacion";
import { formatearMoneda } from "@/lib/formato";
import { estadoDeStock } from "@/services/catalogo";

// "Consultar" de Mi catálogo: la foto, el precio y el stock de cada variante, con el contador de stock a mano (lo
// que antes estaba en la fila del catálogo) y los botones para editar, ajustar el stock y desactivar.
// aviso: el resultado de lo último que se hizo. Va acá adentro porque el aviso flotante de la app queda detrás del
// diálogo (el diálogo nativo se dibuja por encima de todo lo demás).
// La foto se carga, se cambia o se quita ahí mismo, como en la tarjeta (FotoEditable).
export default function DetalleProducto({ producto, emprendimientoId, aviso, onStockGuardado, onError, onAjustarStock, onCambiarActivo, onCambiarFoto }) {
  const stock = stockDe(producto);
  const controladas = producto.variantes.filter((v) => v.controlaStock !== false);
  const unaSola = controladas.length === 1 && !producto.tieneVariantes;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex gap-4">
        <div className="w-32 shrink-0 sm:w-40">
          <FotoEditable producto={producto} onCambiar={(archivo) => onCambiarFoto(producto, archivo)} sizes="10rem" className="aspect-square w-full" />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <p className="text-2xl font-bold tabular-nums">{precioDe(producto)}</p>
          <div className="flex flex-wrap gap-1.5">
            <Insignia tono={stock.tono} icono={stock.icono}>
              {stock.texto}
            </Insignia>
            <Insignia>{producto.activo ? "Activo" : "Inactivo"}</Insignia>
          </div>
          {producto.descripcion && <p className="text-sm text-texto-suave">{producto.descripcion}</p>}
        </div>
      </div>

      <section aria-labelledby="t-stock-producto" className="flex flex-col gap-3">
        <h3 id="t-stock-producto" className="font-semibold">
          {producto.tieneVariantes ? "Variantes y stock" : "Precio y stock"}
        </h3>
        <ul className="divide-y divide-borde rounded-control border border-borde">
          {producto.variantes.map((v) => {
            const controla = v.controlaStock !== false;
            return (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                <span className="flex min-w-0 flex-col">
                  <span className="font-medium">{producto.tieneVariantes ? v.nombreVariante : producto.nombre}</span>
                  <span className="text-sm text-texto-suave tabular-nums">
                    {formatearMoneda(v.precio)}
                    {v.sku && ` · Código ${v.sku}`}
                    {controla && ` · Mínimo ${v.stockMinimo}`}
                  </span>
                </span>
                <InsigniaStock estado={estadoDeStock(v.stockDisponible, v.stockMinimo, controla)} unidades={v.stockDisponible} aPedido={!controla} mostrarUnidades />
              </li>
            );
          })}
        </ul>
        {unaSola ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-texto-suave">Stock a mano</span>
            <ControlStockRapido
              key={`${controladas[0].id}:${controladas[0].stockDisponible}`}
              emprendimientoId={emprendimientoId}
              nombre={producto.nombre}
              variante={controladas[0]}
              onGuardado={(mensaje) => onStockGuardado(producto.id, mensaje)}
              onError={onError}
              onMasOpciones={() => onAjustarStock(producto)}
            />
          </div>
        ) : (
          controladas.length > 0 && (
            <Boton variante="secundario" className="self-start" onClick={() => onAjustarStock(producto)}>
              <Icono nombre="cambiar" className="size-4" />
              Ajustar stock
            </Boton>
          )
        )}
      </section>

      {aviso && (
        <p role="status" className={`rounded-control p-3 text-sm ${aviso.tono === "error" ? "bg-error-suave text-error-texto" : "bg-exito-suave text-exito-texto"}`}>
          {aviso.texto}
        </p>
      )}

      <div className="flex flex-wrap gap-2 border-t border-borde pt-4">
        <Link href={`/catalogo/${producto.id}`} className={clasesBoton({ variante: "secundario" })}>
          <Icono nombre="editar" className="size-4" />
          Editar producto
        </Link>
        <Boton variante={producto.activo ? "secundario" : "exito"} onClick={() => onCambiarActivo(producto, !producto.activo)}>
          {producto.activo ? "Desactivar" : "Activar"}
        </Boton>
      </div>
      {!producto.activo && <p className="-mt-3 text-sm text-texto-suave">Mientras esté inactivo no se puede agregar a un pedido.</p>}
    </div>
  );
}
