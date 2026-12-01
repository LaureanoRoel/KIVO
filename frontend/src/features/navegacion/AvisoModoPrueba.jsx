"use client";

import { FALTAN_CLAVES, USAR_MOCKS } from "@/services/config";

// Franja arriba de todo mientras la app usa datos de prueba (services/config.js). Así nadie confunde el modo
// de prueba con el real: por ejemplo, probar y que no aparezca nada en la base ni llegue el mail.
export default function AvisoModoPrueba() {
  if (!USAR_MOCKS) return null;
  return (
    <p role="status" className="bg-alerta-suave px-4 py-2 text-center text-xs text-alerta-texto">
      <strong className="font-semibold">Modo de prueba: </strong>
      {FALTAN_CLAVES
        ? "pediste el modo real, pero faltan las claves de Supabase en frontend/.env.local. Los datos son de ejemplo y no se guardan en la base."
        : "los datos son de ejemplo y quedan solo en este navegador (se cambia en frontend/.env.local)."}
    </p>
  );
}
