"use client";

import Dialogo from "@/components/organismos/Dialogo";
import { useSesion } from "@/features/auth/SesionContext";
import EnlaceCrearEmprendimiento from "@/features/emprendimientos/EnlaceCrearEmprendimiento";
import ListaEmprendimientos from "@/features/emprendimientos/ListaEmprendimientos";
import { useElegirEmprendimiento } from "@/features/emprendimientos/useElegirEmprendimiento";
import { usePedidosEnCurso } from "@/features/emprendimientos/usePedidosEnCurso";

// Cambiar de emprendimiento en mobile (#85; nuevo diseño "Mis emprendimientos"): hoja desde abajo con la misma
// lista y el mismo "+ Agregar emprendimiento" que el desplegable del perfil en desktop (MenuCuenta).
// Configuración está en la barra de abajo ("Ajustes").
export default function HojaEmprendimientos({ abierto, onCerrar }) {
  const { sesion } = useSesion();
  const { eligiendo, error, elegir } = useElegirEmprendimiento(onCerrar);
  const conteos = usePedidosEnCurso(sesion.emprendimientos, sesion.emprendimientoActivoId, abierto);

  return (
    <Dialogo abierto={abierto} onCerrar={onCerrar} titulo="Mis emprendimientos" descripcion="Elegí con cuál querés trabajar." variante="inferior">
      <ListaEmprendimientos
        emprendimientos={sesion.emprendimientos}
        activoId={sesion.emprendimientoActivoId}
        eligiendoId={eligiendo}
        onElegir={elegir}
        pedidosEnCurso={conteos}
      />
      {error && (
        <p role="alert" className="rounded-control bg-error-suave p-3 text-sm text-error-texto">
          {error}
        </p>
      )}
      <EnlaceCrearEmprendimiento cantidad={sesion.emprendimientos.length} onNavegar={onCerrar} />
    </Dialogo>
  );
}
