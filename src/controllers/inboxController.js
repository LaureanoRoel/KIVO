// Bandeja de WhatsApp: conversaciones, mensajes y pedidos de cada cliente.
//
// Todo va con req.supabase (la sesión de quien llama, así se aplican las políticas RLS) y con
// el businessId que resolvió el authMiddleware, nunca con uno que mande el front.
// Si la lista sale vacía pero en Supabase hay filas, falta la política de lectura para
// "authenticated" sobre conversations, contacts y messages (ver docs/bandeja-whatsapp-ia.md).

const { z } = require('zod');
const { getSupabaseAdmin } = require('../config/supabaseAdmin');
const { sendText, syncDisplayNumber, SENDER_BUSINESS } = require('../services/whatsappSender');

// Etapas del contacto. Si tu columna contacts.stage usa otros valores, cambialos acá y en el front (presentacion.js).
const STAGES = ['NUEVO', 'EN_CONVERSACION', 'INTERESADO', 'CLIENTE', 'PERDIDO'];

const LIST_LIMIT = 100;
const MESSAGES_LIMIT = 300;

const patchSchema = z
  .object({
    aiEnabled: z.boolean().optional(),
    notes: z.string().max(2000, 'Usá hasta 2000 caracteres').optional(),
    read: z.literal(true).optional(), // marcar la conversación como leída
    stage: z.enum(STAGES).optional(), // etapa del contacto (contacts.stage)
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, 'Mandá al menos un campo para actualizar');

const sendSchema = z.object({ body: z.string().trim().min(1, 'Escribí un mensaje').max(1000, 'Usá hasta 1000 caracteres') }).strict();

const uuid = z.string().uuid();
const WINDOW_MS = 24 * 60 * 60 * 1000; // WhatsApp solo permite texto libre hasta 24 h después del último mensaje del cliente

const badId = (res) => res.status(400).json({ error: 'El id de la conversación no es válido' });

// Lista de conversaciones con su contacto y el último mensaje, la más reciente primero.
async function listConversations(req, res, next) {
  try {
    let q = req.supabase
      .from('conversations')
      .select(
        'id, aiEnabled, unreadCount, notes, lastMessageAt, lastInboundAt, ' +
          'contacts!inner(id, name, phoneNumber, stage, clientId), ' +
          'messages(body, type, direction, sender, createdAt)'
      )
      .eq('businessId', req.businessId);
    if (req.query.unread === 'true') q = q.gt('unreadCount', 0); // los filtros van antes de ordenar
    q = q
      .order('lastMessageAt', { ascending: false, nullsFirst: false })
      .limit(LIST_LIMIT)
      // Solo el último mensaje de cada conversación.
      .order('createdAt', { referencedTable: 'messages', ascending: false })
      .limit(1, { referencedTable: 'messages' });

    const { data, error } = await q;
    if (error) throw error;

    res.json(
      (data ?? []).map((c) => ({
        id: c.id,
        aiEnabled: c.aiEnabled === true,
        unreadCount: c.unreadCount ?? 0,
        notes: c.notes ?? '',
        lastMessageAt: c.lastMessageAt,
        lastInboundAt: c.lastInboundAt,
        contact: c.contacts,
        lastMessage: c.messages?.[0] ?? null,
      }))
    );
  } catch (err) {
    next(err);
  }
}

// Devuelve la conversación si es de este emprendimiento; si no, responde 404 y devuelve null.
async function ownConversation(req, res, columns = 'id') {
  if (!uuid.safeParse(req.params.id).success) {
    badId(res);
    return null;
  }
  const { data, error } = await req.supabase
    .from('conversations')
    .select(columns)
    .eq('id', req.params.id)
    .eq('businessId', req.businessId)
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    res.status(404).json({ error: 'Conversación no encontrada' });
    return null;
  }
  return data;
}

// Mensajes de una conversación, del más viejo al más nuevo.
async function listMessages(req, res, next) {
  try {
    if (!(await ownConversation(req, res))) return;
    const { data, error } = await req.supabase
      .from('messages')
      .select('id, direction, sender, type, body, status, createdAt')
      .eq('businessId', req.businessId)
      .eq('conversationId', req.params.id)
      .order('createdAt', { ascending: false })
      .limit(MESSAGES_LIMIT);
    if (error) throw error;
    res.json([...(data ?? [])].reverse());
  } catch (err) {
    next(err);
  }
}

// Prende o apaga la IA de esta conversación, guarda las notas o la marca como leída.
async function updateConversation(req, res, next) {
  try {
    if (!uuid.safeParse(req.params.id).success) return badId(res);
    const parsed = patchSchema.safeParse(req.body);
    if (!parsed.success) {
      const flat = parsed.error.flatten();
      return res.status(400).json({ error: flat.formErrors[0] || 'Datos inválidos', details: flat.fieldErrors });
    }
    const { read, stage, ...rest } = parsed.data;
    const patch = { ...rest };
    if (read) patch.unreadCount = 0;

    if (stage) {
      // La etapa vive en el contacto, no en la conversación.
      const conv = await ownConversation(req, res, 'id, contacts!inner(id)');
      if (!conv) return;
      const { error: stageErr } = await req.supabase
        .from('contacts')
        .update({ stage })
        .eq('id', conv.contacts.id)
        .eq('businessId', req.businessId);
      if (stageErr) throw stageErr;
      if (Object.keys(patch).length === 0) return res.json({ id: conv.id, stage });
    }

    const { data, error } = await req.supabase
      .from('conversations')
      .update(patch)
      .eq('id', req.params.id)
      .eq('businessId', req.businessId)
      .select('id, aiEnabled, unreadCount, notes')
      .maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Conversación no encontrada' });
    res.json(data);
  } catch (err) {
    next(err);
  }
}

// Pedidos del cliente de esta conversación (enlazado por el contacto o por el teléfono).
async function listConversationOrders(req, res, next) {
  try {
    const conv = await ownConversation(req, res, 'id, contacts!inner(id, phoneNumber, clientId)');
    if (!conv) return;

    let clientId = conv.contacts?.clientId ?? null;
    if (!clientId && conv.contacts?.phoneNumber) {
      const { data: client, error: cErr } = await req.supabase
        .from('clients')
        .select('id')
        .eq('businessId', req.businessId)
        .eq('phoneNumber', conv.contacts.phoneNumber)
        .maybeSingle();
      if (cErr) throw cErr;
      clientId = client?.id ?? null;
    }
    if (!clientId) return res.json([]);

    const { data, error } = await req.supabase
      .from('orders')
      .select('id, status, origin, purchaseStatus, total, notes, createdAt')
      .eq('businessId', req.businessId)
      .eq('clientsId', clientId)
      .order('createdAt', { ascending: false })
      .limit(20);
    if (error) throw error;
    res.json(data ?? []);
  } catch (err) {
    next(err);
  }
}

// El emprendedor le escribe al cliente desde la Bandeja. Al intervenir se apaga la IA de esta
// conversación (para que no conteste encima); se puede volver a prender desde la ficha.
async function sendMessage(req, res, next) {
  try {
    const parsed = sendSchema.safeParse(req.body);
    if (!parsed.success) {
      const flat = parsed.error.flatten();
      return res.status(400).json({ error: flat.fieldErrors.body?.[0] || 'Datos inválidos' });
    }
    const conv = await ownConversation(req, res, 'id, lastInboundAt, contacts!inner(phoneNumber)');
    if (!conv) return;

    const phone = conv.contacts?.phoneNumber;
    if (!phone) {
      return res.status(422).json({ error: 'Este contacto no tiene teléfono: no se le puede responder desde acá.' });
    }
    const last = conv.lastInboundAt ? new Date(conv.lastInboundAt).getTime() : 0;
    if (!last || Date.now() - last > WINDOW_MS) {
      return res.status(409).json({
        code: 'WINDOW_CLOSED',
        error: 'Pasaron más de 24 horas desde el último mensaje del cliente. WhatsApp solo deja responder dentro de ese plazo: esperá a que escriba de nuevo.',
      });
    }

    const admin = getSupabaseAdmin();
    try {
      await sendText(admin, { businessId: req.businessId, conversationId: conv.id, to: phone, body: parsed.data.body, sender: SENDER_BUSINESS });
    } catch (err) {
      console.error('[inbox] no se pudo enviar:', err.waCode || '', String(err.message).slice(0, 120));
      if (err.waCode === 131047) {
        return res.status(409).json({ code: 'WINDOW_CLOSED', error: 'WhatsApp no deja responder: pasaron más de 24 horas desde el último mensaje del cliente.' });
      }
      if (err.waCode === 131030) {
        return res.status(422).json({ error: 'Este número no está en la lista de destinatarios permitidos del número de prueba de WhatsApp.' });
      }
      if (/no tiene WhatsApp configurado/.test(String(err.message))) {
        return res.status(422).json({ error: 'Este emprendimiento todavía no tiene WhatsApp conectado.' });
      }
      return res.status(502).json({ error: 'No pudimos enviar el mensaje por WhatsApp. Probá de nuevo en un rato.' });
    }

    // Ya intervino una persona: la IA deja de contestar en esta conversación.
    const { error: aiErr } = await admin
      .from('conversations')
      .update({ aiEnabled: false })
      .eq('id', conv.id)
      .eq('businessId', req.businessId);
    if (aiErr) console.error('[inbox] no se pudo pausar la IA:', aiErr.code || '', aiErr.message);

    res.status(201).json({ sent: true, aiEnabled: false });
  } catch (err) {
    next(err);
  }
}

// Si la cuenta está conectada pero todavía no tiene guardado el número, se le pregunta a Meta (como mucho una vez cada
// 5 minutos por emprendimiento, para no insistir si el token venció).
const SYNC_COOLDOWN_MS = 5 * 60 * 1000;
const lastSyncTry = new Map();
const resetSyncCooldown = () => lastSyncTry.clear(); // solo para las pruebas

// Número de WhatsApp Business de este emprendimiento: el que reciben los clientes (lo registró Meta). Solo se leen
// las columnas públicas de whatsappConfig; el token nunca sale de acá.
async function getAccount(req, res, next) {
  try {
    const { data, error } = await req.supabase
      .from('whatsappConfig')
      .select('displayPhoneNumber, isActive')
      .eq('businessId', req.businessId)
      .order('createdAt', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;

    let displayPhoneNumber = data?.displayPhoneNumber ?? null;
    const isActive = data?.isActive ?? false;

    if (data && isActive && !displayPhoneNumber) {
      const last = lastSyncTry.get(req.businessId) ?? 0;
      if (Date.now() - last > SYNC_COOLDOWN_MS) {
        lastSyncTry.set(req.businessId, Date.now());
        try {
          displayPhoneNumber = (await syncDisplayNumber(getSupabaseAdmin(), req.businessId)) ?? null;
        } catch (err) {
          console.error('[inbox] no se pudo completar el número de la cuenta:', err.code || '', String(err.message).slice(0, 120));
        }
      }
    }

    res.json({ displayPhoneNumber, isActive });
  } catch (err) {
    next(err);
  }
}

module.exports = { getAccount, resetSyncCooldown, listConversations, listMessages, updateConversation, listConversationOrders, sendMessage };
