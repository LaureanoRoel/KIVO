"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import PantallaCarga from "@/components/moleculas/PantallaCarga";
import { useSesion } from "@/features/auth/SesionContext";

// Guarda de las rutas privadas:
// sin sesión → /acceso · sin emprendimientos → /onboarding ·
// sin emprendimiento elegido → /elegir-emprendimiento (salvo que la página no lo necesite).
function destinoPara(sesion, requiereEmprendimiento, permitirSinEmprendimientos) {
  if (!sesion) return "/acceso";
  if (sesion.emprendimientos.length === 0) return permitirSinEmprendimientos ? null : "/onboarding";
  if (requiereEmprendimiento && !sesion.emprendimientoActivoId) return "/elegir-emprendimiento";
  return null;
}

// permitirSinEmprendimientos: solo para /onboarding, que es donde se crea el primero.
export default function RutaProtegida({ children, requiereEmprendimiento = true, permitirSinEmprendimientos = false }) {
  const router = useRouter();
  const { cargando, sesion } = useSesion();
  const destino = cargando ? null : destinoPara(sesion, requiereEmprendimiento, permitirSinEmprendimientos);

  useEffect(() => {
    if (destino) router.replace(destino);
  }, [destino, router]);

  if (cargando || destino) return <PantallaCarga mensaje="Preparando tu espacio…" />;
  return children;
}
