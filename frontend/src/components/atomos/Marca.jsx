import Image from "next/image";

// Marca del producto: el logo (el conejo negro, public/kivo-logo.png, con fondo transparente) y, a su derecha, "Kivo".
// Va en la barra lateral, en la pantalla de ingreso y en "Configuración inicial".
// El logo se mide en "em" (h-[1.2em] = 1,2 veces el tamaño de la letra): así acompaña al nombre en cualquier tamaño,
// chiquito al lado de "Kivo" en la barra y más grande en el ingreso.
const TAMANOS = {
  chico: { texto: "text-xl", logo: "h-[1.2em]" },
  normal: { texto: "text-2xl", logo: "h-[1.2em]" }, // barra lateral y cabeceras
  grande: { texto: "text-4xl lg:text-6xl", logo: "h-[1.5em]" }, // pantalla de ingreso
};

export default function Marca({ tamano = "normal", className = "" }) {
  const { texto, logo } = TAMANOS[tamano];
  return (
    <span className={`inline-flex items-center gap-[0.25em] font-bold tracking-tight whitespace-nowrap ${texto} ${className}`}>
      {/* alt vacío: el nombre ya está escrito al lado. width y height dan la proporción (el tamaño lo pone la clase).
          loading="eager": se ve apenas carga la página (en Next 16 reemplaza a priority). */}
      <Image src="/kivo-logo.png" alt="" width={257} height={400} loading="eager" className={`${logo} w-auto`} />
      Kivo
    </span>
  );
}
