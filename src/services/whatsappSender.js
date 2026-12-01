// Envío de mensajes de texto por la API de WhatsApp Cloud (Meta).
//
// El token y el número se leen de la tabla whatsappConfig del emprendimiento (solo desde el
// backend, con el cliente admin). El token NUNCA se escribe en los logs ni se devuelve.
// Cada mensaje enviado queda guardado en "messages" (direction OUTBOUND), así aparece en la
// Bandeja, y su estado (enviado, entregado, leído) lo va actualizando el webhook de estados.

const GRAPH_VERSION = () => process.env.WHATSAPP_GRAPH_VERSION || 'v23.0';
const TIMEOUT_MS = 10000;
const MAX_BODY = 1000;
const SYNC_TIMEOUT_MS = 5000;

// Quien escribió el mensaje saliente: 'ai' = la IA, 'owner' = el emprendedor desde la Bandeja (el CHECK de messages.sender admite customer, owner y ai).
const SENDER_AI = 'ai';
const SENDER_BUSINESS = 'owner';

async function getConfig(admin, businessId) {
  const { data, error } = await admin
    .from('whatsappConfig')
    .select('PHONE_NUMBER_ID, ACCESS_TOKEN, isActive')
    .eq('businessId', businessId)
    .maybeSingle();
  if (error) throw error;
  if (!data || data.isActive === false || !data.PHONE_NUMBER_ID || !data.ACCESS_TOKEN) {
    throw new Error('El emprendimiento no tiene WhatsApp configurado y activo');
  }
  return data;
}

// Manda el texto y lo guarda. Devuelve { waMessageId }.
// `to` es el teléfono del cliente tal como llegó en el webhook (solo dígitos, con el 9 si es
// argentino). Si Meta lo rechaza ("131030", destinatario fuera de la lista del número de
// prueba), hay que agregarlo como destinatario en el panel de Meta.
async function sendText(admin, { businessId, conversationId, to, body, sender = SENDER_AI, fetchImpl = fetch }) {
  const text = String(body ?? '').trim().slice(0, MAX_BODY);
  if (!text) throw new Error('Mensaje vacío');
  if (!/^\d{6,20}$/.test(String(to))) throw new Error('Teléfono de destino inválido');

  const cfg = await getConfig(admin, businessId);

  // Argentina: WhatsApp entrega el número como 549<área><número>, pero en la lista de destinatarios del
  // número de prueba de Meta suele figurar sin el 9 (54<área><número>) y rechaza el 549 con 131030.
  // Se prueba primero tal cual llegó y, solo si Meta responde 131030, sin el 9.
  const intentos = [String(to)];
  const ar = /^549(\d{10})$/.exec(String(to));
  if (ar) intentos.push(`54${ar[1]}`);

  let json;
  let ultimoError;
  for (const destino of intentos) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetchImpl(
        `https://graph.facebook.com/${GRAPH_VERSION()}/${encodeURIComponent(cfg.PHONE_NUMBER_ID)}/messages`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.ACCESS_TOKEN}` },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: destino,
            type: 'text',
            text: { body: text, preview_url: false },
          }),
          signal: controller.signal,
        }
      );
      json = await res.json().catch(() => ({}));
      if (res.ok) {
        ultimoError = null;
        break;
      }
      const e = json?.error ?? {};
      // Solo el código y el tipo del error de Meta: nunca el token ni el cuerpo enviado.
      const failure = new Error(`WhatsApp API ${res.status} code=${e.code ?? '?'} type=${e.type ?? '?'}`);
      failure.waCode = e.code ?? null; // 131030 = destinatario fuera de la lista, 131047 = pasaron 24 h
      failure.waStatus = res.status;
      ultimoError = failure;
      if (failure.waCode !== 131030) break; // otro error: probar con otro formato de número no sirve
      if (destino !== intentos[intentos.length - 1]) console.log('[whatsapp] Meta rechazó el 549 (131030): se reintenta sin el 9');
    } finally {
      clearTimeout(timer);
    }
  }
  if (ultimoError) throw ultimoError;

  const waMessageId = json?.messages?.[0]?.id ?? null;
  const now = new Date().toISOString();

  // Si falla el guardado el mensaje ya salió: se avisa por log, sin tirar abajo el flujo.
  try {
    const { error } = await admin.from('messages').insert({
      businessId,
      conversationId,
      waMessageId,
      direction: 'OUTBOUND',
      sender,
      type: 'text',
      body: text,
      status: 'SENT',
      createdAt: now,
    });
    if (error) throw error;
    await admin
      .from('conversations')
      .update({ lastMessageAt: now })
      .eq('id', conversationId)
      .eq('businessId', businessId);
  } catch (err) {
    console.error('[whatsapp] el mensaje salió pero no se pudo guardar:', err.code || '', err.message);
  }

  return { waMessageId };
}

// Le pregunta a Meta el número visible de la cuenta (display_phone_number) y lo guarda en whatsappConfig, así no
// hay que cargarlo a mano en cada emprendimiento. Devuelve el número, o null si Meta no lo da (token vencido, sin
// cuenta conectada, sin red…). Nunca tira error ni escribe el token en los logs.
async function syncDisplayNumber(admin, businessId, { fetchImpl = fetch } = {}) {
  let cfg;
  try {
    cfg = await getConfig(admin, businessId);
  } catch {
    return null; // sin WhatsApp configurado y activo
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SYNC_TIMEOUT_MS);
  try {
    const res = await fetchImpl(
      `https://graph.facebook.com/${GRAPH_VERSION()}/${encodeURIComponent(cfg.PHONE_NUMBER_ID)}?fields=display_phone_number`,
      { headers: { Authorization: `Bearer ${cfg.ACCESS_TOKEN}` }, signal: controller.signal }
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error('[whatsapp] no se pudo leer el número de la cuenta, código de Meta:', json?.error?.code ?? res.status);
      return null;
    }
    const number = typeof json?.display_phone_number === 'string' ? json.display_phone_number.trim() : '';
    if (!number) return null;

    const { error } = await admin.from('whatsappConfig').update({ displayPhoneNumber: number }).eq('businessId', businessId);
    if (error) console.error('[whatsapp] no se pudo guardar el número de la cuenta:', error.code || '', error.message);
    return number;
  } catch (err) {
    console.error('[whatsapp] no se pudo consultar el número de la cuenta:', err.name || 'error');
    return null;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { sendText, syncDisplayNumber, SENDER_AI, SENDER_BUSINESS };