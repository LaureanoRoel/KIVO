import RutaProtegida from "@/features/auth/RutaProtegida";
import PantallaOnboarding from "@/features/emprendimientos/PantallaOnboarding";

export const metadata = { title: "Configuración inicial" };

// Necesita sesión, pero no un emprendimiento (justamente acá se crea el primero o uno nuevo).
export default function OnboardingPage() {
  return (
    <RutaProtegida requiereEmprendimiento={false} permitirSinEmprendimientos>
      <PantallaOnboarding />
    </RutaProtegida>
  );
}
