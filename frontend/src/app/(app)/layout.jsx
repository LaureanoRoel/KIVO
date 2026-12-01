import RutaProtegida from "@/features/auth/RutaProtegida";
import MarcoApp from "@/features/navegacion/MarcoApp";
import { ArranqueRecorrido } from "@/features/recorrido/RecorridoContext";

// Todas las páginas de (app) necesitan sesión y un emprendimiento elegido,
// y comparten la navegación (barra inferior en mobile, barra lateral en desktop).
// La primera vez que se entra, arranca solo el recorrido guiado (ArranqueRecorrido).
export default function AppLayout({ children }) {
  return (
    <RutaProtegida>
      <ArranqueRecorrido />
      <MarcoApp>{children}</MarcoApp>
    </RutaProtegida>
  );
}
