import FormularioRegistro from "@/features/auth/FormularioRegistro";
import MarcoAcceso from "@/features/auth/MarcoAcceso";

export const metadata = { title: "Creá tu cuenta" };

export default function RegistroPage() {
  return (
    <MarcoAcceso>
      <FormularioRegistro />
    </MarcoAcceso>
  );
}
