import Link from "next/link";
import Icono from "@/components/atomos/Icono";

// Módulo Bento con un número destacado (#20): título, valor, detalle y, opcional, ícono o enlace.
export default function TarjetaMetrica({ titulo, valor, detalle, icono, enlace }) {
  return (
    <section className="flex flex-col gap-2 rounded-tarjeta border border-borde bg-superficie p-6">
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-sm font-medium text-texto-suave lg:text-base lg:text-texto">{titulo}</h2>
        {icono && <Icono nombre={icono} className="size-5 text-texto-suave" />}
        {enlace && (
          <Link href={enlace.href} className="text-sm text-texto-suave underline underline-offset-4 hover:text-texto">
            {enlace.texto}
          </Link>
        )}
      </div>
      {/* En mobile van de a dos por fila: un monto largo ("$ 722.300") tiene que entrar sin salirse */}
      <p className="text-xl font-bold break-words sm:text-3xl lg:text-4xl">{valor}</p>
      {detalle && <p className="text-xs text-texto-suave lg:text-sm">{detalle}</p>}
    </section>
  );
}
