// Cliente de Supabase (librería oficial, la misma que usa backend). Solo se usa para el LOGIN:
// Supabase Auth nos da el token que después mandamos en cada pedido a la API de backend.
// Si faltan las claves en .env.local, queda en null y la app sigue en modo de prueba.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const claveAnonima = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabaseConfigurado = Boolean(url && claveAnonima);

// La "anon key" es pública por diseño (va en el navegador); igual no se sube al repo.
// Supabase guarda la sesión en el localStorage y renueva el token solo antes de que venza.
// detectSessionInUrl: false → el link del mail de confirmación NO deja la sesión abierta sola:
// la persona vuelve a /acceso y entra con su correo y contraseña (ver leerVueltaDelCorreo).
export const supabase = supabaseConfigurado ? createClient(url, claveAnonima, { auth: { detectSessionInUrl: false } }) : null;
