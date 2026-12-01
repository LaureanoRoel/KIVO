import PantallaProducto from "@/features/catalogo/PantallaProducto";

export const metadata = { title: "Editar producto" };

// En Next 16 `params` llega como promesa: hay que esperarla.
export default async function EditarProductoPage({ params }) {
  const { id } = await params;
  return <PantallaProducto productoId={id} />;
}
