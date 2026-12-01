const { createClient } = require('@supabase/supabase-js');

// Cliente con service role. SE SALTA LA RLS: usarlo solo donde no hay sesión de usuario
// (hoy, el webhook de WhatsApp) y siempre filtrando por el businessId que se resolvió en el
// backend. Nunca exponerlo al front ni usarlo en las rutas con sesión (esas usan req.supabase).
// Se crea recién al primer uso, así el resto de la API arranca aunque la clave no esté.
let client;

function getSupabaseAdmin() {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Falta SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY para el webhook de WhatsApp');
  }
  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

module.exports = { getSupabaseAdmin };
