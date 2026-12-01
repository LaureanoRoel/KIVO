import Link from "next/link";
import Boton, { clasesBoton } from "@/components/atomos/Boton";
import Insignia from "@/components/atomos/Insignia";
import FotoEditable from "@/features/catalogo/FotoEditable";
import { precioDe, stockDe } from "@/features/catalogo/presentacion";

// Tarjeta de Mi catálogo (nuevo diseño): foto, nombre, precio, stock y estado; abajo, Consultar, Editar y
// Desactivar (o Activar, en verde). La foto es lo principal: se carga, se cambia o se quita ahí mismo
// (FotoEditable). En el celular la foto va a la izquierda, para que entren más productos.
// Los botones se acomodan solos (flex-wrap): si no entran los tres en un renglón, el último baja.
export default function TarjetaProducto({ producto, onConsultar, onCambiarActivo, onCambiarFoto }) {
  const stock = stockDe(producto);
  return (
    <li data-recorrido="producto" className="flex flex-col gap-3 rounded-tarjeta border border-borde bg-superficie p-3">
      <div className="flex gap-3 lg:flex-col">
        <div className="w-28 shrink-0 lg:w-full">
          <FotoEditable
            producto={producto}
            onCambiar={(archivo) => onCambiarFoto(producto, archivo)}
            atenuada={!producto.activo}
            className="aspect-square w-full lg:aspect-[4/3]"
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <h3 className="line-clamp-2 font-semibold">{producto.nombre}</h3>
          <p className="text-lg font-bold tabular-nums">{precioDe(producto)}</p>
          <div className="flex flex-wrap gap-1.5">
            <Insignia tono={stock.tono} icono={stock.icono}>
              {stock.texto}
            </Insignia>
            <Insignia>{producto.activo ? "Activo" : "Inactivo"}</Insignia>
          </div>
        </div>
      </div>
      {/* El nombre del producto va en el aria-label para que el lector de pantalla no oiga diez "Editar" iguales;
          empieza con el texto visible, así la orden por voz ("tocar Editar") sigue funcionando. */}
      <div className="mt-auto flex flex-wrap gap-1.5">
        <Boton variante="secundario" tamano="chico" className="flex-1" aria-label={`Consultar ${producto.nombre}`} onClick={() => onConsultar(producto)}>
          Consultar
        </Boton>
        <Link href={`/catalogo/${producto.id}`} aria-label={`Editar ${producto.nombre}`} className={`${clasesBoton({ variante: "secundario", tamano: "chico" })} flex-1`}>
          Editar
        </Link>
        <Boton
          variante={producto.activo ? "secundario" : "exito"}
          tamano="chico"
          className="flex-1"
          aria-label={`${producto.activo ? "Desactivar" : "Activar"} ${producto.nombre}`}
          onClick={() => onCambiarActivo(producto, !producto.activo)}
        >
          {producto.activo ? "Desactivar" : "Activar"}
        </Boton>
      </div>
    </li>
  );
}
