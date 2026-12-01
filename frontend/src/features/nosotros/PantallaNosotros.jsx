import Icono from "@/components/atomos/Icono";
import ContenedorPagina from "@/components/organismos/ContenedorPagina";
import { EQUIPO } from "@/features/nosotros/equipo";
import TarjetaIntegrante from "@/features/nosotros/TarjetaIntegrante";

// La última tarjeta, si queda sola en su fila, va centrada en vez de pegada a la izquierda:
// - celular (2 columnas): ocupa las dos (col-span-2) y se angosta al ancho de una (la mitad menos medio gap de 1rem);
// - escritorio (3 columnas): arranca en la columna del medio (lg:col-start-2).
// Con 7 personas queda sola en los dos tamaños; las clases se arman según cuántas haya, por si se suma alguien más.
function claseUltima(total) {
  const solaEnCelular = total % 2 === 1;
  const solaEnEscritorio = total % 3 === 1;
  return [
    solaEnCelular && "col-span-2 mx-auto w-[calc(50%-0.5rem)] lg:col-span-1 lg:mx-0 lg:w-auto",
    solaEnEscritorio && "lg:col-start-2",
  ]
    .filter(Boolean)
    .join(" ");
}

// Acerca de nosotros (pedido de Laureano, 2026-11-27): quiénes hicimos Kivo, con la foto en círculo, el nombre, el
// LinkedIn y, al pasar el mouse o tocar la foto, el rol de cada uno. Dos columnas en el celular y tres en escritorio.
export default function PantallaNosotros() {
  return (
    <ContenedorPagina>
      <header className="flex flex-col gap-2 lg:col-span-12">
        <h1 className="text-titulo">Acerca de nosotros</h1>
        <p className="max-w-2xl text-texto-suave">
          Somos el Equipo 8 de InnovaLab. Hicimos Kivo para que quienes venden por WhatsApp tengan sus pedidos, su
          catálogo y su stock en un solo lugar.
        </p>
        <p className="flex items-center gap-2 text-sm text-texto-suave">
          <Icono nombre="girar" className="size-4" />
          Pasá el mouse por una foto (o tocala, en el celular) para ver qué hace cada uno.
        </p>
      </header>

      <ul aria-label="Integrantes del equipo" className="grid grid-cols-2 gap-4 lg:col-span-12 lg:max-w-5xl lg:grid-cols-3 lg:gap-6">
        {EQUIPO.map((integrante, indice) => (
          <TarjetaIntegrante
            key={integrante.id}
            integrante={integrante}
            className={indice === EQUIPO.length - 1 ? claseUltima(EQUIPO.length) : ""}
          />
        ))}
      </ul>
    </ContenedorPagina>
  );
}
