// Pruebas del webhook de WhatsApp (/api/whatsapp/webhook) con una base de mentira en memoria.
// No usa Supabase ni Meta: la firma se calcula acá con el mismo método que usa Meta.

const crypto = require('crypto');
const request = require('supertest');

jest.mock('../config/supabaseAdmin', () => ({ getSupabaseAdmin: jest.fn() }));

const { getSupabaseAdmin } = require('../config/supabaseAdmin');
const { createFakeAdmin } = require('./helpers/fakeSupabaseAdmin');
const { verifySignature, extractEvents, bodyFromMessage } = require('../services/whatsappService');

process.env.WHATSAPP_VERIFY_TOKEN = 'token-de-verificacion';
process.env.WHATSAPP_APP_SECRET = 'secreto-de-la-app';
const app = require('../app');

const ANA = 'aaaaaaaa-0000-0000-0000-000000000001';
const BETO = 'bbbbbbbb-0000-0000-0000-000000000002';
const PHONE_ANA = 'phone-id-ana';

const firmar = (raw, secret = process.env.WHATSAPP_APP_SECRET) =>
  'sha256=' + crypto.createHmac('sha256', secret).update(raw).digest('hex');

// Payload como lo manda Meta (un mensaje de texto de un cliente).
const payloadTexto = ({ phoneNumberId = PHONE_ANA, id = 'wamid.1', from = '5491122334455', body = 'Hola', ts = '1766500000', extra = {} } = {}) => ({
  object: 'whatsapp_business_account',
  entry: [
    {
      id: 'waba-1',
      changes: [
        {
          field: 'messages',
          value: {
            messaging_product: 'whatsapp',
            metadata: { display_phone_number: '5491100000000', phone_number_id: phoneNumberId },
            contacts: [{ profile: { name: 'Maria' }, wa_id: from }],
            messages: [{ from, id, timestamp: ts, type: 'text', text: { body }, ...extra }],
          },
        },
      ],
    },
  ],
});

const payloadEstado = (id, status, phoneNumberId = PHONE_ANA) => ({
  object: 'whatsapp_business_account',
  entry: [
    {
      id: 'waba-1',
      changes: [
        {
          field: 'messages',
          value: {
            messaging_product: 'whatsapp',
            metadata: { phone_number_id: phoneNumberId },
            statuses: [{ id, status, timestamp: '1766500100', recipient_id: '5491122334455' }],
          },
        },
      ],
    },
  ],
});

// Manda el JSON ya firmado, como Meta.
const enviar = (payload, { firma } = {}) => {
  const raw = JSON.stringify(payload);
  const req = request(app).post('/api/whatsapp/webhook').set('Content-Type', 'application/json');
  if (firma !== null) req.set('X-Hub-Signature-256', firma ?? firmar(raw));
  return req.send(raw);
};

let admin;
beforeEach(() => {
  admin = createFakeAdmin({
    whatsappConfig: [
      { id: 'cfg1', businessId: ANA, PHONE_NUMBER_ID: PHONE_ANA, isActive: true },
      { id: 'cfg2', businessId: BETO, PHONE_NUMBER_ID: 'phone-id-beto', isActive: true },
    ],
  });
  getSupabaseAdmin.mockReturnValue(admin);
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe('GET /api/whatsapp/webhook (verificación de Meta)', () => {
  const url = '/api/whatsapp/webhook';

  test('devuelve el challenge si el token coincide', async () => {
    const res = await request(app).get(url).query({ 'hub.mode': 'subscribe', 'hub.verify_token': 'token-de-verificacion', 'hub.challenge': '1158201444' });
    expect(res.status).toBe(200);
    expect(res.text).toBe('1158201444');
    expect(res.headers['content-type']).toMatch(/text\/plain/);
  });

  test('con otro token da 403', async () => {
    const res = await request(app).get(url).query({ 'hub.mode': 'subscribe', 'hub.verify_token': 'otro', 'hub.challenge': '1' });
    expect(res.status).toBe(403);
  });

  test('sin parámetros da 403', async () => {
    expect((await request(app).get(url)).status).toBe(403);
  });

  test('con un modo distinto de subscribe da 403', async () => {
    const res = await request(app).get(url).query({ 'hub.mode': 'unsubscribe', 'hub.verify_token': 'token-de-verificacion', 'hub.challenge': '1' });
    expect(res.status).toBe(403);
  });

  test('sin WHATSAPP_VERIFY_TOKEN configurado da 500 y no deja pasar a nadie', async () => {
    const guardado = process.env.WHATSAPP_VERIFY_TOKEN;
    delete process.env.WHATSAPP_VERIFY_TOKEN;
    try {
      const res = await request(app).get(url).query({ 'hub.mode': 'subscribe', 'hub.verify_token': 'x', 'hub.challenge': '1' });
      expect(res.status).toBe(500);
    } finally {
      process.env.WHATSAPP_VERIFY_TOKEN = guardado;
    }
  });
});

describe('POST /api/whatsapp/webhook: firma', () => {
  test('sin firma da 401 y no guarda nada', async () => {
    const res = await enviar(payloadTexto(), { firma: null });
    expect(res.status).toBe(401);
    expect(admin.tables.messages).toHaveLength(0);
  });

  test('con firma de otra clave da 401', async () => {
    const raw = JSON.stringify(payloadTexto());
    const res = await enviar(payloadTexto(), { firma: firmar(raw, 'otra-clave') });
    expect(res.status).toBe(401);
    expect(admin.tables.messages).toHaveLength(0);
  });

  test('con la firma de otro cuerpo da 401 (el cuerpo fue alterado)', async () => {
    const firmaDelOriginal = firmar(JSON.stringify(payloadTexto({ body: 'original' })));
    const res = await enviar(payloadTexto({ body: 'alterado' }), { firma: firmaDelOriginal });
    expect(res.status).toBe(401);
    expect(admin.tables.messages).toHaveLength(0);
  });

  test('con firma mal formada da 401', async () => {
    expect((await enviar(payloadTexto(), { firma: 'sha256=zzz' })).status).toBe(401);
    expect((await enviar(payloadTexto(), { firma: 'md5=abcd' })).status).toBe(401);
  });

  test('sin WHATSAPP_APP_SECRET configurado da 500 (no acepta nada sin poder verificar)', async () => {
    const guardado = process.env.WHATSAPP_APP_SECRET;
    delete process.env.WHATSAPP_APP_SECRET;
    try {
      const res = await enviar(payloadTexto(), { firma: 'sha256=' + 'a'.repeat(64) });
      expect(res.status).toBe(500);
      expect(admin.tables.messages).toHaveLength(0);
    } finally {
      process.env.WHATSAPP_APP_SECRET = guardado;
    }
  });
});

describe('POST /api/whatsapp/webhook: mensajes entrantes', () => {
  test('guarda contacto, conversación y mensaje en el emprendimiento del número', async () => {
    const res = await enviar(payloadTexto());
    expect(res.status).toBe(200);

    expect(admin.tables.contacts).toHaveLength(1);
    expect(admin.tables.contacts[0]).toMatchObject({ businessId: ANA, phoneNumber: '5491122334455', name: 'Maria', stage: 'NUEVO' });
    expect(admin.tables.conversations).toHaveLength(1);
    expect(admin.tables.conversations[0]).toMatchObject({ businessId: ANA, unreadCount: 1, aiEnabled: false });
    expect(admin.tables.messages).toHaveLength(1);
    expect(admin.tables.messages[0]).toMatchObject({
      businessId: ANA,
      waMessageId: 'wamid.1',
      direction: 'INBOUND',
      sender: 'customer',
      type: 'text',
      body: 'Hola',
    });
    expect(admin.tables.conversations[0].lastInboundAt).toBe(new Date(1766500000 * 1000).toISOString());
  });

  test('si Meta reintenta el mismo mensaje no se duplica ni suma no leídos', async () => {
    await enviar(payloadTexto({ id: 'wamid.7' }));
    const res = await enviar(payloadTexto({ id: 'wamid.7' }));
    expect(res.status).toBe(200);
    expect(admin.tables.messages).toHaveLength(1);
    expect(admin.tables.conversations[0].unreadCount).toBe(1);
  });

  test('dos mensajes del mismo cliente van a la misma conversación y suman no leídos', async () => {
    await enviar(payloadTexto({ id: 'wamid.1', body: 'uno' }));
    await enviar(payloadTexto({ id: 'wamid.2', body: 'dos', ts: '1766500050' }));
    expect(admin.tables.contacts).toHaveLength(1);
    expect(admin.tables.conversations).toHaveLength(1);
    expect(admin.tables.messages).toHaveLength(2);
    expect(admin.tables.conversations[0].unreadCount).toBe(2);
    expect(admin.tables.conversations[0].lastMessageAt).toBe(new Date(1766500050 * 1000).toISOString());
  });

  test('un mensaje viejo que llega tarde no atrasa la fecha del último mensaje', async () => {
    await enviar(payloadTexto({ id: 'wamid.2', ts: '1766500050' }));
    await enviar(payloadTexto({ id: 'wamid.1', ts: '1766500000' }));
    expect(admin.tables.conversations[0].lastMessageAt).toBe(new Date(1766500050 * 1000).toISOString());
    expect(admin.tables.conversations[0].unreadCount).toBe(2);
  });

  test('el mismo teléfono en otro emprendimiento es otro contacto', async () => {
    await enviar(payloadTexto({ id: 'wamid.1' }));
    await enviar(payloadTexto({ id: 'wamid.2', phoneNumberId: 'phone-id-beto' }));
    expect(admin.tables.contacts).toHaveLength(2);
    expect(admin.tables.contacts.map((c) => c.businessId).sort()).toEqual([ANA, BETO].sort());
    expect(admin.tables.messages.map((m) => m.businessId).sort()).toEqual([ANA, BETO].sort());
  });

  test('un número que no es de ningún emprendimiento se ignora con 200', async () => {
    const res = await enviar(payloadTexto({ phoneNumberId: 'desconocido' }));
    expect(res.status).toBe(200);
    expect(admin.tables.contacts).toHaveLength(0);
    expect(admin.tables.messages).toHaveLength(0);
  });

  test('un emprendimiento con WhatsApp desactivado se ignora', async () => {
    admin.tables.whatsappConfig[0].isActive = false;
    const res = await enviar(payloadTexto());
    expect(res.status).toBe(200);
    expect(admin.tables.messages).toHaveLength(0);
  });

  test('usuario con nombre de usuario (sin teléfono): se guarda por BSUID', async () => {
    const payload = payloadTexto();
    const value = payload.entry[0].changes[0].value;
    value.contacts = [{ profile: { name: 'Lu', username: 'lu_ok' }, user_id: 'AR.1111' }];
    value.messages = [{ from_user_id: 'AR.1111', id: 'wamid.b1', timestamp: '1766500000', type: 'text', text: { body: 'hola' } }];
    const res = await enviar(payload);
    expect(res.status).toBe(200);
    expect(admin.tables.contacts[0]).toMatchObject({ businessId: ANA, bsuid: 'AR.1111', phoneNumber: null, name: 'Lu' });
    expect(admin.tables.messages[0].waMessageId).toBe('wamid.b1');
  });

  test('si primero se conocía el teléfono y después llega el BSUID, se completa el mismo contacto', async () => {
    await enviar(payloadTexto({ id: 'wamid.1' }));
    await enviar(payloadTexto({ id: 'wamid.2', extra: { from_user_id: 'AR.2222' } }));
    expect(admin.tables.contacts).toHaveLength(1);
    expect(admin.tables.contacts[0]).toMatchObject({ phoneNumber: '5491122334455', bsuid: 'AR.2222' });
  });

  test('un mensaje sin teléfono ni BSUID se ignora', async () => {
    const payload = payloadTexto();
    const value = payload.entry[0].changes[0].value;
    value.contacts = [];
    value.messages = [{ id: 'wamid.x', timestamp: '1766500000', type: 'text', text: { body: 'hola' } }];
    const res = await enviar(payload);
    expect(res.status).toBe(200);
    expect(admin.tables.messages).toHaveLength(0);
  });

  test('un audio se guarda con su tipo y sin texto', async () => {
    const payload = payloadTexto();
    payload.entry[0].changes[0].value.messages = [{ from: '5491122334455', id: 'wamid.a1', timestamp: '1766500000', type: 'audio', audio: { id: 'media-1' } }];
    const res = await enviar(payload);
    expect(res.status).toBe(200);
    expect(admin.tables.messages[0]).toMatchObject({ type: 'audio', body: null });
  });

  test('si falla la base responde 500 para que Meta reintente, y el reintento funciona', async () => {
    admin.failNext('messages', 'insert', { code: 'XX000', message: 'se cayó la base' });
    const raw = JSON.stringify(payloadTexto({ id: 'wamid.9' }));
    const primero = await enviar(payloadTexto({ id: 'wamid.9' }), { firma: firmar(raw) });
    expect(primero.status).toBe(500);
    expect(admin.tables.messages).toHaveLength(0);

    const segundo = await enviar(payloadTexto({ id: 'wamid.9' }), { firma: firmar(raw) });
    expect(segundo.status).toBe(200);
    expect(admin.tables.messages).toHaveLength(1);
    expect(admin.tables.contacts).toHaveLength(1);
  });

  test('un cuerpo que no es de WhatsApp se responde 200 sin guardar nada', async () => {
    const res = await enviar({ hola: 'mundo' });
    expect(res.status).toBe(200);
    expect(admin.tables.messages).toHaveLength(0);
  });

  test('no escribe el contenido del mensaje ni el teléfono en los logs', async () => {
    await enviar(payloadTexto({ body: 'texto-privado-123', from: '5491199887766' }));
    const escrito = [...console.log.mock.calls, ...console.error.mock.calls].flat().join(' ');
    expect(escrito).not.toContain('texto-privado-123');
    expect(escrito).not.toContain('5491199887766');
  });
});

describe('POST /api/whatsapp/webhook: estados de los mensajes enviados', () => {
  const sembrar = (status) =>
    admin.tables.messages.push({ id: 'm1', businessId: ANA, conversationId: 'c1', waMessageId: 'wamid.out', direction: 'OUTBOUND', sender: 'owner', status });

  test('avanza de enviado a entregado y a leído', async () => {
    sembrar('SENT');
    await enviar(payloadEstado('wamid.out', 'delivered'));
    expect(admin.tables.messages[0].status).toBe('DELIVERED');
    await enviar(payloadEstado('wamid.out', 'read'));
    expect(admin.tables.messages[0].status).toBe('READ');
  });

  test('no retrocede: un "entregado" tardío no pisa un "leído"', async () => {
    sembrar('READ');
    const res = await enviar(payloadEstado('wamid.out', 'delivered'));
    expect(res.status).toBe(200);
    expect(admin.tables.messages[0].status).toBe('READ');
  });

  test('marca el fallo de un mensaje enviado', async () => {
    sembrar('SENT');
    await enviar(payloadEstado('wamid.out', 'failed'));
    expect(admin.tables.messages[0].status).toBe('FAILED');
  });

  test('no toca mensajes de otro emprendimiento aunque coincida el id', async () => {
    sembrar('SENT');
    admin.tables.messages[0].businessId = BETO;
    await enviar(payloadEstado('wamid.out', 'read'));
    expect(admin.tables.messages[0].status).toBe('SENT');
  });

  test('un estado de un mensaje que no conocemos se ignora con 200', async () => {
    const res = await enviar(payloadEstado('wamid.desconocido', 'read'));
    expect(res.status).toBe(200);
  });
});

describe('funciones del servicio', () => {
  test('verifySignature acepta la firma correcta y rechaza lo demás', () => {
    const raw = Buffer.from('{"a":1}');
    const ok = firmar(raw, 'k');
    expect(verifySignature(raw, ok, 'k')).toBe(true);
    expect(verifySignature(raw, ok, 'otra')).toBe(false);
    expect(verifySignature(Buffer.from('{"a":2}'), ok, 'k')).toBe(false);
    expect(verifySignature(raw, undefined, 'k')).toBe(false);
    expect(verifySignature('{"a":1}', ok, 'k')).toBe(false); // sin Buffer no hay cuerpo crudo
    expect(verifySignature(raw, ok, '')).toBe(false);
  });

  test('extractEvents deja solo dígitos en el teléfono y tolera basura', () => {
    expect(extractEvents(null)).toEqual({ inbound: [], statuses: [] });
    expect(extractEvents({ object: 'otra_cosa' })).toEqual({ inbound: [], statuses: [] });
    const { inbound } = extractEvents(payloadTexto({ from: '+54 9 11 2233-4455' }));
    expect(inbound[0].phone).toBe('5491122334455');
  });

  test('bodyFromMessage lee el texto según el tipo', () => {
    expect(bodyFromMessage({ type: 'text', text: { body: 'hola' } })).toBe('hola');
    expect(bodyFromMessage({ type: 'image', image: { caption: 'foto' } })).toBe('foto');
    expect(bodyFromMessage({ type: 'button', button: { text: 'Sí' } })).toBe('Sí');
    expect(bodyFromMessage({ type: 'interactive', interactive: { list_reply: { title: 'Opción 2' } } })).toBe('Opción 2');
    expect(bodyFromMessage({ type: 'location', location: {} })).toBeNull();
  });
});
