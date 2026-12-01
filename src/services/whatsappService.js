const crypto = require('crypto');

// ---------------------------------------------------------------------------------------
// Seguridad del webhook
// ---------------------------------------------------------------------------------------

// Meta firma el cuerpo EXACTO que manda con HMAC-SHA256 y la clave de la app, en el header
// X-Hub-Signature-256 ("sha256=<hex>"). Se compara en tiempo constante.
function verifySignature(rawBody, header, appSecret) {
  if (!Buffer.isBuffer(rawBody) || typeof header !== 'string' || !appSecret) return false;
  const [algo, hex] = header.split('=');
  if (algo !== 'sha256' || !/^[0-9a-f]{64}$/i.test(hex || '')) return false;
  const expected = crypto.createHmac('sha256', appSecret).update(rawBody).digest();
  const received = Buffer.from(hex, 'hex');
  return received.length === expected.length && crypto.timingSafeEqual(received, expected);
}

// Compara dos textos en tiempo constante (para el token de verificación del GET).
function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

// ---------------------------------------------------------------------------------------
// Lectura del payload de Meta
// ---------------------------------------------------------------------------------------

const digits = (v) => {
  if (v === undefined || v === null) return null;
  const d = String(v).replace(/\D/g, '');
  return d || null;
};

function tsToIso(ts) {
  const n = Number(ts);
  return Number.isFinite(n) && n > 0 ? new Date(n * 1000).toISOString() : new Date().toISOString();
}

// Texto que se guarda según el tipo de mensaje. Lo que no es texto (audio, imagen sin
// epígrafe, ubicación...) queda con body null y su tipo en "type".
function bodyFromMessage(m) {
  switch (m.type) {
    case 'text':
      return m.text?.body ?? null;
    case 'image':
    case 'video':
    case 'document':
      return m[m.type]?.caption ?? null;
    case 'button':
      return m.button?.text ?? null;
    case 'interactive':
      return m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? null;
    case 'reaction':
      return m.reaction?.emoji ?? null;
    default:
      return null;
  }
}

// Devuelve { inbound: [...], statuses: [...] }. Tolera payloads raros: lo que no se entiende
// se ignora. El teléfono (from / wa_id) puede faltar cuando el usuario activó un nombre de
// usuario: en ese caso viene solo el BSUID (from_user_id / user_id).
function extractEvents(payload) {
  const inbound = [];
  const statuses = [];
  if (!payload || payload.object !== 'whatsapp_business_account' || !Array.isArray(payload.entry)) {
    return { inbound, statuses };
  }
  for (const entry of payload.entry) {
    for (const change of entry?.changes ?? []) {
      if (change?.field !== 'messages') continue;
      const value = change.value ?? {};
      const phoneNumberId = value.metadata?.phone_number_id;
      if (!phoneNumberId) continue;
      const contacts = Array.isArray(value.contacts) ? value.contacts : [];

      for (const m of value.messages ?? []) {
        if (!m?.id) continue;
        const phone = digits(m.from);
        const bsuid = m.from_user_id ?? null;
        const contact =
          contacts.find(
            (c) => (phone && digits(c?.wa_id) === phone) || (bsuid && c?.user_id === bsuid)
          ) ?? contacts[0];
        inbound.push({
          phoneNumberId,
          waMessageId: m.id,
          phone: phone ?? digits(contact?.wa_id),
          bsuid: bsuid ?? contact?.user_id ?? null,
          name: contact?.profile?.name ?? contact?.profile?.username ?? null,
          type: m.type ?? 'text',
          body: bodyFromMessage(m),
          createdAt: tsToIso(m.timestamp),
        });
      }

      for (const s of value.statuses ?? []) {
        if (!s?.id || !s.status) continue;
        statuses.push({
          phoneNumberId,
          waMessageId: s.id,
          status: String(s.status).toLowerCase(),
          // Si Meta no pudo entregar el mensaje, dice por qué (ej. 131026 = no se puede entregar, 131030 = no permitido).
          errorCode: s.errors?.[0]?.code ?? null,
        });
      }
    }
  }
  return { inbound, statuses };
}

// ---------------------------------------------------------------------------------------
// Guardado en la base (cliente con service role)
// ---------------------------------------------------------------------------------------

const UNIQUE_VIOLATION = '23505';

async function findBusinessId(admin, phoneNumberId) {
  const { data, error } = await admin
    .from('whatsappConfig')
    .select('businessId, isActive')
    .eq('PHONE_NUMBER_ID', phoneNumberId)
    .maybeSingle();
  if (error) throw error;
  if (!data || data.isActive === false) return null;
  return data.businessId;
}

async function findContact(admin, businessId, { phone, bsuid }) {
  const cols = 'id, name, phoneNumber, bsuid';
  if (bsuid) {
    const { data, error } = await admin
      .from('contacts')
      .select(cols)
      .eq('businessId', businessId)
      .eq('bsuid', bsuid)
      .maybeSingle();
    if (error) throw error;
    if (data) return data;
  }
  if (phone) {
    const { data, error } = await admin
      .from('contacts')
      .select(cols)
      .eq('businessId', businessId)
      .eq('phoneNumber', phone)
      .maybeSingle();
    if (error) throw error;
    if (data) return data;
  }
  return null;
}

// Busca al contacto por BSUID o por teléfono y, si no existe, lo crea. Si lo encuentra por un
// dato y ahora llega el otro (por ejemplo, se conocía el teléfono y aparece el BSUID), lo completa.
async function upsertContact(admin, businessId, ev) {
  const found = await findContact(admin, businessId, ev);
  if (found) {
    const patch = {};
    if (ev.bsuid && !found.bsuid) patch.bsuid = ev.bsuid;
    if (ev.phone && !found.phoneNumber) patch.phoneNumber = ev.phone;
    if (ev.name && !found.name) patch.name = ev.name;
    if (Object.keys(patch).length) {
      const { error } = await admin
        .from('contacts')
        .update(patch)
        .eq('id', found.id)
        .eq('businessId', businessId);
      // Si otro contacto ya tiene ese dato, no se pisa: el mensaje se guarda igual.
      if (error && error.code !== UNIQUE_VIOLATION) throw error;
      if (!error) Object.assign(found, patch);
    }
    return found;
  }

  const { data, error } = await admin
    .from('contacts')
    .insert({ businessId, name: ev.name, phoneNumber: ev.phone, bsuid: ev.bsuid })
    .select('id, name, phoneNumber, bsuid')
    .single();
  if (error) {
    if (error.code === UNIQUE_VIOLATION) {
      // Dos mensajes del mismo contacto llegaron a la vez: ya lo creó el otro.
      const again = await findContact(admin, businessId, ev);
      if (again) return again;
    }
    throw error;
  }
  return data;
}

async function getOrCreateConversation(admin, businessId, contactId) {
  const cols = 'id, unreadCount, lastMessageAt, lastInboundAt';
  const select = () =>
    admin
      .from('conversations')
      .select(cols)
      .eq('businessId', businessId)
      .eq('contactId', contactId)
      .maybeSingle();

  const { data: existing, error: e1 } = await select();
  if (e1) throw e1;
  if (existing) return existing;

  const { data, error } = await admin
    .from('conversations')
    .insert({ businessId, contactId })
    .select(cols)
    .single();
  if (error) {
    if (error.code === UNIQUE_VIOLATION) {
      const { data: again, error: e2 } = await select();
      if (e2) throw e2;
      if (again) return again;
    }
    throw error;
  }
  return data;
}

// Guarda un mensaje entrante. Devuelve 'saved', 'duplicate' (Meta reintentó) o 'ignored'
// (el número no pertenece a ningún emprendimiento activo).
async function saveInbound(admin, ev, hooks = {}) {
  const businessId = await findBusinessId(admin, ev.phoneNumberId);
  if (!businessId) return 'ignored';
  if (!ev.phone && !ev.bsuid) return 'ignored';

  const contact = await upsertContact(admin, businessId, ev);
  const conversation = await getOrCreateConversation(admin, businessId, contact.id);

  const { error } = await admin
    .from('messages')
    .insert({
      businessId,
      conversationId: conversation.id,
      waMessageId: ev.waMessageId,
      direction: 'INBOUND',
      sender: 'customer',
      type: ev.type,
      body: ev.body,
      status: 'DELIVERED',
      createdAt: ev.createdAt,
    })
    .select('id')
    .single();
  if (error) {
    if (error.code === UNIQUE_VIOLATION) return 'duplicate'; // idempotencia por waMessageId
    throw error;
  }

  const patch = { unreadCount: (conversation.unreadCount ?? 0) + 1 };
  if (!conversation.lastInboundAt || conversation.lastInboundAt < ev.createdAt) {
    patch.lastInboundAt = ev.createdAt;
  }
  if (!conversation.lastMessageAt || conversation.lastMessageAt < ev.createdAt) {
    patch.lastMessageAt = ev.createdAt;
  }
  const { error: upErr } = await admin
    .from('conversations')
    .update(patch)
    .eq('id', conversation.id)
    .eq('businessId', businessId);
  if (upErr) throw upErr;
  // Aviso para quien quiera reaccionar al mensaje nuevo (la IA). Es solo "anotar": no puede
  // hacer fallar el guardado, que ya terminó.
  try {
    hooks.onSaved?.({ ev, businessId, contact, conversation: { ...conversation, ...patch } });
  } catch {
    /* un fallo del aviso no afecta al webhook */
  }
  return 'saved';
}

// Estados que Meta informa de los mensajes que enviamos. Solo avanzan: si "leído" llega antes
// que "entregado", el "entregado" que llega después no lo pisa.
const STATUS_MAP = { sent: 'SENT', delivered: 'DELIVERED', read: 'READ', failed: 'FAILED' };
const CAN_REPLACE = { DELIVERED: ['SENT'], READ: ['SENT', 'DELIVERED'], FAILED: ['SENT'] };

async function saveStatus(admin, ev) {
  const next = STATUS_MAP[ev.status];
  const previous = next && CAN_REPLACE[next];
  if (!previous) return 'ignored';
  const businessId = await findBusinessId(admin, ev.phoneNumberId);
  if (!businessId) return 'ignored';
  // Solo el código del error (nunca el teléfono ni el texto) para poder diagnosticar entregas fallidas.
  if (next === 'FAILED') console.error('[whatsapp] mensaje no entregado, código de Meta:', ev.errorCode ?? 'sin código');
  const { error } = await admin
    .from('messages')
    .update({ status: next })
    .eq('waMessageId', ev.waMessageId)
    .eq('businessId', businessId)
    .in('status', previous);
  if (error) throw error;
  return 'saved';
}

// Procesa todo lo que trae un webhook. Si algo falla lanza el error: el controlador responde
// 500 y Meta reintenta; como se deduplica por waMessageId, reintentar es seguro.
async function processWebhook(admin, payload, hooks = {}) {
  const { inbound, statuses } = extractEvents(payload);
  const result = { saved: 0, duplicate: 0, ignored: 0, statuses: 0 };
  for (const ev of inbound) {
    const r = await saveInbound(admin, ev, hooks);
    result[r] += 1;
  }
  for (const ev of statuses) {
    const r = await saveStatus(admin, ev);
    if (r === 'saved') result.statuses += 1;
  }
  return result;
}

module.exports = {
  verifySignature,
  safeEqual,
  extractEvents,
  bodyFromMessage,
  processWebhook,
};