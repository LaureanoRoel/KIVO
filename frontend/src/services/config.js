// Interruptor general: ¿datos de prueba o backend real? (ver .env.example)
import { supabaseConfigurado } from "@/services/supabase";

// Modo real solo si se pidió (NEXT_PUBLIC_USAR_MOCKS=false) Y están las claves de Supabase.
export const USAR_MOCKS = process.env.NEXT_PUBLIC_USAR_MOCKS !== "false" || !supabaseConfigurado;

// Se pidió el modo real pero faltan las claves de Supabase: la app sigue en modo de prueba y lo avisa
// (AvisoModoPrueba), para que no parezca que "no se guarda nada en la base".
export const FALTAN_CLAVES = process.env.NEXT_PUBLIC_USAR_MOCKS === "false" && !supabaseConfigurado;

// La guía del equipo pide NEXT_PUBLIC_API_URL=http://localhost:4000 (sin /api); acá se lo sumamos.
export const URL_API = `${(process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "")}/api`;
