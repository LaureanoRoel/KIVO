import Link from "next/link";
import { clasesBoton } from "@/components/atomos/Boton";
import Icono from "@/components/atomos/Icono";

// Banner del Inicio (nuevo diseño): caja rosa con la frase de la marca y el botón oscuro para cargar un pedido.
// El texto chico del diseño (#435540) tiene 3,8:1 sobre el rosa: va en el color del texto (7,6:1).
export default function BannerInicio({ className = "" }) {
  return (
    <section aria-labelledby="t-banner" className={`flex flex-col gap-3 rounded-tarjeta bg-acento p-5 text-texto ${className}`}>
      <p className="text-xs font-semibold tracking-wide uppercase">Tu negocio en movimiento</p>
      <h2 id="t-banner" className="text-xl font-semibold text-balance">
        Una nueva venta, una nueva historia.
      </h2>
      <p className="text-sm">Cargá tus pedidos en un solo lugar.</p>
      <Link href="/pedidos/nuevo" className={`${clasesBoton({ anchoCompleto: true })} mt-auto`}>
        <Icono nombre="mas" className="size-4" />
        Ingresar nuevo pedido
      </Link>
    </section>
  );
}
