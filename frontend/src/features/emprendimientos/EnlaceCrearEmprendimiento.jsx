import Link from "next/link";
import { clasesBoton } from "@/components/atomos/Boton";
import Icono from "@/components/atomos/Icono";
import { MAX_EMPRENDIMIENTOS } from "@/services/auth";

// Pie del selector de emprendimientos (nuevo diseño): "+ Agregar emprendimiento", rosa como los botones de crear.
// Lleva a "Configuración inicial" (/onboarding). La cuenta admite hasta 3: con los 3 usados, solo lo avisa (el
// diseño muestra el botón también con 3, pero ahí no habría dónde sumar otro).
export default function EnlaceCrearEmprendimiento({ cantidad, onNavegar }) {
  if (cantidad >= MAX_EMPRENDIMIENTOS) {
    return <p className="px-3 py-2 text-center text-xs text-texto-suave">Ya usás los {MAX_EMPRENDIMIENTOS} emprendimientos de tu cuenta.</p>;
  }
  return (
    <Link href="/onboarding" onClick={onNavegar} className={clasesBoton({ variante: "acento", anchoCompleto: true })}>
      <Icono nombre="mas" className="size-4" />
      Agregar emprendimiento
      <span className="sr-only">
        ({cantidad} de {MAX_EMPRENDIMIENTOS} usados)
      </span>
    </Link>
  );
}
