"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import PantallaCarga from "@/components/moleculas/PantallaCarga";
import { useSesion } from "@/features/auth/SesionContext";

// La raíz "/" no tiene contenido: manda al dashboard o al acceso según la sesión.
export default function RedireccionInicial() {
  const router = useRouter();
  const { cargando, sesion } = useSesion();

  useEffect(() => {
    if (!cargando) router.replace(sesion ? "/dashboard" : "/acceso");
  }, [cargando, sesion, router]);

  return <PantallaCarga />;
}
