import FormularioRecuperar from "@/features/auth/FormularioRecuperar";
import MarcoAcceso from "@/features/auth/MarcoAcceso";

export const metadata = { title: "Recuperar contraseña" };

export default function RecuperarPage() {
  return (
    <MarcoAcceso>
      <FormularioRecuperar />
    </MarcoAcceso>
  );
}
