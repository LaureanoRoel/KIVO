"use client";

import { useEffect, useState } from "react";
import Icono from "@/components/atomos/Icono";
import { formatearTelefono } from "@/features/bandeja/presentacion";
import { obtenerCuentaWhatsapp } from "@/services/cuenta-whatsapp";

const boton =
  "inline-flex min-h-tactil items-center justify-center rounded-control border border-borde bg-superficie px-4 text-sm font-semibold hover:bg-fondo focus-visible:outline-2 focus-visible:outline-primario";

// El número de WhatsApp del emprendimiento, a la vista: el de la cuenta de WhatsApp Business conectada, el que
// reciben los clientes (lo trae backend, GET /api/inbox/account). Con copiar y abrir en WhatsApp para compartirlo.
// Sin número conectado se avisa; si la API no responde (por ejemplo, una versión vieja de backend), no se muestra nada.
export default function NumeroDelEmprendimiento({ emprendimientoId, className = "" }) {
  const [cuenta, setCuenta] = useState({ estado: "cargando", numero: null });
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    let vigente = true;
    obtenerCuentaWhatsapp(emprendimientoId)
      .then(({ numero }) => vigente && setCuenta({ estado: "listo", numero }))
      .catch(() => vigente && setCuenta({ estado: "error", numero: null }));
    return () => {
      vigente = false;
    };
  }, [emprendimientoId]);

  if (cuenta.estado !== "listo") return null;

  const digitos = (cuenta.numero ?? "").replace(/\D/g, "");
  if (!digitos) {
    return (
      <section aria-label="Número de WhatsApp" className={`rounded-tarjeta border border-dashed border-borde bg-superficie p-4 text-sm text-texto-suave lg:max-w-2xl ${className}`}>
        Todavía no hay un número de WhatsApp conectado a tu emprendimiento. Se vincula con la cuenta de WhatsApp Business.
      </section>
    );
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(`+${digitos}`);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Sin permiso para copiar: el número queda a la vista para copiarlo a mano.
    }
  }

  return (
    <section aria-labelledby="t-numero-whatsapp" className={`flex flex-wrap items-center gap-3 rounded-tarjeta border border-borde bg-superficie p-4 lg:max-w-2xl ${className}`}>
      <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-fondo">
        <Icono nombre="burbuja" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 id="t-numero-whatsapp" className="text-sm text-texto-suave">
          Tus clientes te escriben a este número
        </h2>
        <p className="text-lg font-semibold tabular-nums">{formatearTelefono(digitos)}</p>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={copiar} aria-live="polite" className={boton}>
          {copiado ? "Copiado" : "Copiar"}
        </button>
        <a href={`https://wa.me/${digitos}`} target="_blank" rel="noopener noreferrer" className={boton}>
          Abrir en WhatsApp
        </a>
      </div>
    </section>
  );
}
