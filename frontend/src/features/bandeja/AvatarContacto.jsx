import Icono from "@/components/atomos/Icono";
import { iniciales } from "@/lib/formato";
import { CANALES, colorAvatar } from "@/features/bandeja/presentacion";

// Círculo de color con las iniciales y, abajo a la derecha, el ícono del canal por donde escribe (WhatsApp, Instagram…).
export default function AvatarContacto({ contacto, canal = "whatsapp", tamano = "size-11" }) {
  const datos = CANALES[canal] ?? CANALES.whatsapp;
  return (
    <span className={`relative flex ${tamano} shrink-0`}>
      <span aria-hidden="true" className={`flex size-full items-center justify-center rounded-full text-sm font-semibold text-white ${colorAvatar(contacto)}`}>
        {contacto.nombre ? iniciales(contacto.nombre) : "#"}
      </span>
      <span
        role="img"
        aria-label={`Por ${datos.etiqueta}`}
        className={`absolute -bottom-0.5 -right-0.5 flex size-[18px] items-center justify-center rounded-full border-2 border-white text-white ${datos.fondo}`}
      >
        <Icono nombre={datos.icono} className="size-2.5" />
      </span>
    </span>
  );
}
