import Link from "next/link";
import { clasesBoton } from "@/components/atomos/Boton";
import Marca from "@/components/atomos/Marca";

// Un link que no existe (mal escrito o viejo): en vez del "404 | This page could not be found" de Next, se explica qué
// pasó y cómo volver. "/" lleva solo al Inicio o al ingreso, según haya sesión (RedireccionInicial).
export default function PaginaNoEncontrada() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <Marca />
      <p className="text-sm font-semibold tracking-wider text-texto-suave uppercase">Error 404</p>
      <h1 className="text-titulo">No encontramos esta página</h1>
      <p className="max-w-md text-texto-suave">
        Puede que el link esté mal escrito o que la página ya no exista. Tus datos no se tocaron: el problema es solo la
        dirección.
      </p>
      <Link href="/" className={clasesBoton()}>
        Volver a Kivo
      </Link>
    </main>
  );
}
