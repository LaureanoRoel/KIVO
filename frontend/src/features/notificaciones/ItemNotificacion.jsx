import Link from "next/link";
import Icono from "@/components/atomos/Icono";
import { tiempoRelativo } from "@/lib/formato";

const ESTILOS = {
  pedido_nuevo: { icono: "pedidos", fondo: "bg-primario-suave text-texto" },
  stock_bajo: { icono: "alerta", fondo: "bg-alerta-suave text-alerta-texto" },
  sin_stock: { icono: "alerta", fondo: "bg-error-suave text-error-texto" },
};

// Una notificación: ícono según el tipo, título, detalle y cuándo pasó. Lleva a su sección.
export default function ItemNotificacion({ notificacion, onNavegar }) {
  const { icono, fondo } = ESTILOS[notificacion.tipo];

  return (
    <Link
      href={notificacion.href}
      onClick={onNavegar}
      className="flex min-h-tactil items-start gap-3 rounded-control p-3 hover:bg-fondo focus-visible:outline-2 focus-visible:outline-primario"
    >
      <span className={`flex size-9 items-center justify-center rounded-full ${fondo}`}>
        <Icono nombre={icono} className="size-4" />
      </span>
      <span className="flex flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-2 text-sm font-semibold">
          {notificacion.titulo}
          {!notificacion.vista && <span className="size-2 rounded-full bg-error" aria-label="Nueva" />}
        </span>
        <span className="text-xs text-texto-suave">{notificacion.detalle}</span>
        {notificacion.fecha && <span className="text-xs text-texto-suave">{tiempoRelativo(notificacion.fecha)}</span>}
      </span>
    </Link>
  );
}
