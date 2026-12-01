const { getSupabaseAdmin } = require('../config/supabaseAdmin');
const { verifySignature, safeEqual, processWebhook } = require('../services/whatsappService');
const whatsappOrderAI = require('../services/whatsappOrderAI');

// GET: Meta lo llama una vez, al configurar el webhook, para comprobar que somos nosotros.
// Hay que devolver el "challenge" tal cual si el token coincide con el que cargamos en Meta.
function verifyChallenge(req, res) {
  const expected = process.env.WHATSAPP_VERIFY_TOKEN;
  if (!expected) {
    console.error('[whatsapp] WHATSAPP_VERIFY_TOKEN no está configurado');
    return res.sendStatus(500);
  }
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  if (mode === 'subscribe' && safeEqual(token, expected) && challenge !== undefined) {
    return res.status(200).type('text/plain').send(String(challenge));
  }
  return res.sendStatus(403);
}

// POST: mensajes y estados. Orden: firma -> guardado -> 200.
// Si el guardado falla se responde 500 para que Meta reintente (no se pierde el mensaje).
// En los logs no se escribe el contenido de los mensajes ni los teléfonos.
async function receive(req, res) {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (!appSecret) {
    console.error('[whatsapp] WHATSAPP_APP_SECRET no está configurado');
    return res.sendStatus(500);
  }
  if (!verifySignature(req.rawBody, req.get('X-Hub-Signature-256'), appSecret)) {
    return res.sendStatus(401);
  }
  try {
    const admin = getSupabaseAdmin();
    const saved = [];
    const result = await processWebhook(admin, req.body, { onSaved: (s) => saved.push(s) });
    console.log('[whatsapp] webhook procesado', JSON.stringify(result));
    res.sendStatus(200);
    // La IA se ejecuta DESPUÉS de contestarle a Meta (tarda varios segundos y Meta espera rápido).
    // Si WHATSAPP_AI_ENABLED no es "true", no hace nada.
    if (saved.length && whatsappOrderAI.isEnabled()) {
      setImmediate(() => {
        Promise.resolve(whatsappOrderAI.handleSaved(admin, saved)).catch((err) =>
          console.error('[whatsapp-ai] falló:', err.code || '', String(err.message).slice(0, 120))
        );
      });
    }
    return undefined;
  } catch (err) {
    console.error('[whatsapp] error al procesar el webhook:', err.code || '', err.message);
    return res.sendStatus(500);
  }
}

module.exports = { verifyChallenge, receive };