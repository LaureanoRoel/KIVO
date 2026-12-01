import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSesion } from "@/features/auth/SesionContext";

// Cambiar de emprendimiento desde el selector (#85): lo usan el desplegable de la barra lateral y la hoja de
// mobile. Cambiar no cierra la sesión ni saca de la pantalla: cada pantalla vuelve a pedir sus datos con el
// emprendimiento nuevo. alTerminar: cierra el selector.
export function useElegirEmprendimiento(alTerminar) {
  const { sesion, cambiarEmprendimiento } = useSesion();
  const router = useRouter();
  const ruta = usePathname();
  const [eligiendo, setEligiendo] = useState(null);
  const [error, setError] = useState("");

  async function elegir(id) {
    if (id === sesion.emprendimientoActivoId) return alTerminar();
    setEligiendo(id);
    setError("");
    try {
      await cambiarEmprendimiento(id);
      alTerminar();
      // La ficha de un producto es del emprendimiento anterior: se vuelve al catálogo.
      if (/^\/catalogo\/.+/.test(ruta)) router.push("/catalogo");
    } catch (e) {
      setError(e.message);
    } finally {
      setEligiendo(null);
    }
  }

  return { eligiendo, error, elegir };
}
