import RutaProtegida from "@/features/auth/RutaProtegida";
import SelectorEmprendimiento from "@/features/emprendimientos/SelectorEmprendimiento";

export const metadata = { title: "Elegí tu emprendimiento" };

// Necesita sesión, pero no un emprendimiento elegido (es justamente donde se elige).
export default function ElegirEmprendimientoPage() {
  return (
    <RutaProtegida requiereEmprendimiento={false}>
      <SelectorEmprendimiento />
    </RutaProtegida>
  );
}
