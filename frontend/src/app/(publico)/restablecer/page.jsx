import FormularioNuevaContrasena from "@/features/auth/FormularioNuevaContrasena";
import MarcoAcceso from "@/features/auth/MarcoAcceso";

export const metadata = { title: "Nueva contraseña" };

// Sin redirección: aunque haya una sesión abierta, desde el link del mail se tiene que poder cambiar la contraseña.
export default function RestablecerPage() {
  return (
    <MarcoAcceso sinRedireccion>
      <FormularioNuevaContrasena />
    </MarcoAcceso>
  );
}
