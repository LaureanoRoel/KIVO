import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import { AvisosProvider } from "@/components/organismos/Avisos";
import AvisoInactividad from "@/features/auth/AvisoInactividad";
import { SesionProvider } from "@/features/auth/SesionContext";
import AvisoModoPrueba from "@/features/navegacion/AvisoModoPrueba";
import MonitorConexion from "@/features/navegacion/MonitorConexion";
import { RecorridoProvider } from "@/features/recorrido/RecorridoContext";
import "./globals.css";

// Letra de los diseños de Yamila. next/font viene con Next (no es una librería aparte): la descarga al armar el
// sitio y la sirve desde nuestro dominio, sin pedirle nada a Google cuando alguien entra.
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

// Serif gruesa del título grande del Asistente IA (nuevo diseño). Solo se usa ahí, con la clase font-titular.
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
});

export const metadata = {
  title: { default: "Kivo", template: "%s · Kivo" },
  description: "Kivo: pedidos, ventas y stock para emprendedores",
};

export default function RootLayout({ children }) {
  return (
    <html lang="es" className={`${jakarta.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <AvisoModoPrueba />
        <AvisosProvider>
          {/* El recorrido guiado va adentro de la sesión y sigue abierto al pasar de una pantalla a otra. El aviso de
              inactividad también: a los 15 minutos sin usar la app cierra la sesión, en cualquier pantalla. */}
          <SesionProvider>
            <RecorridoProvider>{children}</RecorridoProvider>
            <AvisoInactividad />
          </SesionProvider>
          <MonitorConexion />
        </AvisosProvider>
      </body>
    </html>
  );
}
