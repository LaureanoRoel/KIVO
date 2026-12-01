import FormularioIngreso from "@/features/auth/FormularioIngreso";
import MarcoAcceso from "@/features/auth/MarcoAcceso";

export const metadata = { title: "Ingresar" };

export default function AccesoPage() {
  return (
    <MarcoAcceso>
      <FormularioIngreso />
    </MarcoAcceso>
  );
}
