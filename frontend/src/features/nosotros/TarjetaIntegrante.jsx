"use client";

import { useState } from "react";
import Image from "next/image";
import { clasesBoton } from "@/components/atomos/Boton";
import Icono from "@/components/atomos/Icono";
import { ROLES } from "@/features/nosotros/equipo";

// Logo de LinkedIn dibujado acá (cuadrado azul con "in"), sin librerías de íconos. Lleva el azul de LinkedIn: 5,6:1
// sobre el gris del botón.
function LogoLinkedIn() {
  return (
    <svg viewBox="0 0 24 24" className="size-5 shrink-0" aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="4" fill="#0a66c2" />
      <circle cx="7.4" cy="7.6" r="1.5" fill="#fff" />
      <path
        d="M6.1 10h2.6v7.6H6.1z M10.4 10h2.5v1.1c.5-.8 1.5-1.3 2.6-1.3 2 0 3.1 1.3 3.1 3.7v4.1h-2.6V14c0-1.1-.5-1.8-1.4-1.8-1 0-1.6.7-1.6 1.8v3.6h-2.6z"
        fill="#fff"
      />
    </svg>
  );
}

// Un integrante: su foto en un círculo (o sus iniciales), su nombre y su LinkedIn. La foto se da vuelta y muestra el rol:
// - con el mouse, mientras está encima de la tarjeta (group-hover). En Tailwind v4, hover: solo actúa en pantallas con
//   mouse, así que en el celular no queda "pegado" después de tocar;
// - con un clic, un toque o Enter/Espacio (es un botón), queda dada vuelta hasta el próximo (aria-pressed).
// El giro es 3D: perspective-* le da profundidad, transform-3d deja las dos caras en el mismo espacio 3D,
// backface-hidden esconde cada cara cuando queda de espaldas y rotate-y-180 gira sobre el eje vertical. Con "reducir
// movimiento" activado en el sistema, cambia sin animación (motion-reduce:transition-none).
// className: la pone PantallaNosotros, por ejemplo para centrar la última tarjeta si queda sola en su fila.
export default function TarjetaIntegrante({ integrante, className = "" }) {
  const { nombre, iniciales, rol, foto, linkedin } = integrante;
  const [volteada, setVolteada] = useState(false);
  const estilo = ROLES[rol];

  return (
    <li className={`group flex flex-col items-center gap-3 rounded-tarjeta border border-borde bg-superficie p-4 text-center lg:gap-4 lg:p-6 ${className}`}>
      <button
        type="button"
        onClick={() => setVolteada((valor) => !valor)}
        aria-pressed={volteada}
        className="relative size-28 shrink-0 rounded-full perspective-midrange focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primario lg:size-40"
      >
        <span className="sr-only">Ver el rol de {nombre}</span>
        <span
          aria-hidden="true"
          className={`relative block size-full rounded-full transition-transform duration-500 ease-out transform-3d group-hover:rotate-y-180 motion-reduce:transition-none ${volteada ? "rotate-y-180" : ""}`}
        >
          {/* Frente: la foto o, mientras no haya, las iniciales */}
          <span className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-full border border-borde bg-primario-suave text-3xl font-bold text-texto backface-hidden lg:text-4xl">
            {foto ? <Image src={foto} alt="" width={320} height={320} className="size-full object-cover" /> : iniciales}
          </span>
          {/* Dorso: el rol. En el celular el círculo es más chico y va sin la descripción. */}
          <span
            className={`absolute inset-0 flex rotate-y-180 flex-col items-center justify-center gap-1 rounded-full px-3 text-texto backface-hidden lg:px-5 ${estilo.fondo}`}
          >
            <Icono nombre={estilo.icono} className="size-6 lg:size-7" />
            <span className="text-base leading-tight font-bold lg:text-lg">{rol}</span>
            <span className="hidden text-xs leading-snug font-medium lg:block">{estilo.descripcion}</span>
          </span>
        </span>
        {/* Pista de que se puede dar vuelta: dos flechas en círculo, en la esquina */}
        <span
          aria-hidden="true"
          className="absolute right-0 bottom-0 flex size-8 items-center justify-center rounded-full border border-borde bg-superficie text-texto-suave shadow-sm lg:right-1 lg:bottom-1"
        >
          <Icono nombre="girar" className="size-4" />
        </span>
      </button>

      <div>
        <h2 className="font-semibold text-balance lg:text-lg">{nombre}</h2>
        {/* El rol, para el lector de pantalla (la cara de atrás es solo visual) */}
        <p className="sr-only">
          {rol}: {estilo.descripcion}.
        </p>
      </div>

      {linkedin && (
        <a
          href={linkedin}
          target="_blank"
          rel="noopener noreferrer"
          className={`${clasesBoton({ variante: "secundario" })} mt-auto w-full`}
        >
          <LogoLinkedIn />
          LinkedIn
          <span className="sr-only"> de {nombre} (se abre en otra pestaña)</span>
        </a>
      )}
    </li>
  );
}
