// Pruebas del enganche entre el webhook y la IA, y del envío de mensajes. Sin Meta ni Supabase.

const crypto = require('crypto');
const request = require('supertest');

jest.mock('../config/supabaseAdmin', () => ({ getSupabaseAdmin: jest.fn() }));
jest.mock('../services/whatsappOrderAI', () => ({
  isEnabled: jest.fn(),
  handleSaved: jest.fn().mockResolvedValue(undefined),
}));

const { getSupabaseAdmin } = require('../config/supabaseAdmin');
const whatsappOrderAI = require('../services/whatsappOrderAI');
const { createFakeAdmin } = require('./helpers/fakeSupabaseAdmin');
const { sendText } = require('../services/whatsappSender');

process.env.WHATSAPP_VERIFY_TOKEN = 'token-de-verificacion';
process.env.WHATSAPP_APP_SECRET = 'secreto-de-la-app';
const app = require('../app');

const BIZ = 'aaaaaaaa-0000-0000-0000-000000000001';
const PHONE_ID = 'phone-id-ana';

const payload = (id = 'wamid.1', body = 'Hola') => ({
  object: 'whatsapp_business_account',
  entry: [
    {
      id: 'waba-1',
      changes: [
        {
          field: 'messages',
          value: {
            messaging_product: 'whatsapp',
            metadata: { phone_number_id: PHONE_ID },
            contacts: [{ profile: { name: 'Maria' }, wa_id: '5491122334455' }],
            messages: [{ from: '5491122334455', id, timestamp: '1766500000', type: 'text', text: { body } }],
          },
        },
      ],
    },
  ],
});

const enviar = (p) => {
  const raw = JSON.stringify(p);
  const firma = 'sha256=' + crypto.createHmac('sha256', process.env.WHATSAPP_APP_SECRET).update(raw).digest('hex');
  return request(app).post('/api/whatsapp/webhook').set('Content-Type', 'application/json').set('X-Hub-Signature-256', firma).send(raw);
};

const esperarSetImmediate = () => new Promise((r) => setImmediate(r));

let admin;
beforeEach(() => {
  admin = createFakeAdmin({
    whatsappConfig: [{ id: 'cfg', businessId: BIZ, PHONE_NUMBER_ID: PHONE_ID, ACCESS_TOKEN: 'TOKEN-SECRETO', isActive: true }],
  });
  getSupabaseAdmin.mockReturnValue(admin);
  whatsappOrderAI.isEnabled.mockReset();
  whatsappOrderAI.handleSaved.mockClear();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe('webhook -> IA', () => {
  test('con la IA activada, un mensaje nuevo se le pasa DESPUÉS de contestar 200', async () => {
    whatsappOrderAI.isEnabled.mockReturnValue(true);
    const res = await enviar(payload());
    expect(res.status).toBe(200);
    await esperarSetImmediate();
    expect(whatsappOrderAI.handleSaved).toHaveBeenCalledTimes(1);
    const [adminArg, saved] = whatsappOrderAI.handleSaved.mock.calls[0];
    expect(adminArg).toBe(admin);
    expect(saved).toHaveLength(1);
    expect(saved[0].businessId).toBe(BIZ);
    expect(saved[0].ev).toMatchObject({ waMessageId: 'wamid.1', body: 'Hola', phone: '5491122334455' });
    expect(saved[0].contact.id).toBeTruthy();
    expect(saved[0].conversation.id).toBeTruthy();
  });

  test('con la IA apagada no se la llama', async () => {
    whatsappOrderAI.isEnabled.mockReturnValue(false);
    expect((await enviar(payload())).status).toBe(200);
    await esperarSetImmediate();
    expect(whatsappOrderAI.handleSaved).not.toHaveBeenCalled();
  });

  test('si Meta reintenta el mismo mensaje, la IA no se dispara dos veces', async () => {
    whatsappOrderAI.isEnabled.mockReturnValue(true);
    await enviar(payload('wamid.9'));
    await enviar(payload('wamid.9'));
    await esperarSetImmediate();
    expect(whatsappOrderAI.handleSaved).toHaveBeenCalledTimes(1);
  });

  test('un número que no es de ningún emprendimiento no dispara la IA', async () => {
    whatsappOrderAI.isEnabled.mockReturnValue(true);
    const p = payload();
    p.entry[0].changes[0].value.metadata.phone_number_id = 'desconocido';
    expect((await enviar(p)).status).toBe(200);
    await esperarSetImmediate();
    expect(whatsappOrderAI.handleSaved).not.toHaveBeenCalled();
  });

  test('el mensaje se guarda igual aunque la IA falle', async () => {
    whatsappOrderAI.isEnabled.mockReturnValue(true);
    whatsappOrderAI.handleSaved.mockRejectedValueOnce(new Error('boom'));
    expect((await enviar(payload())).status).toBe(200);
    await esperarSetImmediate();
    expect(admin.tables.messages).toHaveLength(1);
  });
});

describe('sendText', () => {
  const fakeFetch = (status, body) => jest.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body });
  const conv = () => admin.tables.conversations.push({ id: 'conv-1', businessId: BIZ, contactId: 'c1', lastMessageAt: null }) && 'conv-1';

  test('manda el mensaje con el token del emprendimiento y lo guarda como saliente', async () => {
    const conversationId = conv();
    const fetchImpl = fakeFetch(200, { messages: [{ id: 'wamid.OUT1' }] });
    const r = await sendText(admin, { businessId: BIZ, conversationId, to: '5491122334455', body: 'Hola!', fetchImpl });

    expect(r).toEqual({ waMessageId: 'wamid.OUT1' });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toContain(`/${PHONE_ID}/messages`);
    expect(init.headers.Authorization).toBe('Bearer TOKEN-SECRETO');
    expect(JSON.parse(init.body)).toMatchObject({ messaging_product: 'whatsapp', to: '5491122334455', type: 'text', text: { body: 'Hola!' } });

    const saved = admin.tables.messages.find((m) => m.waMessageId === 'wamid.OUT1');
    expect(saved).toMatchObject({ direction: 'OUTBOUND', sender: 'ai', body: 'Hola!', status: 'SENT', businessId: BIZ, conversationId });
    expect(admin.tables.conversations[0].lastMessageAt).toBeTruthy();
  });

  test('si Meta rechaza, el error no incluye el token ni el texto y no se guarda nada', async () => {
    const conversationId = conv();
    const fetchImpl = fakeFetch(400, { error: { code: 131030, type: 'OAuthException', message: 'no está en la lista TOKEN-SECRETO' } });
    const err = await sendText(admin, { businessId: BIZ, conversationId, to: '5491122334455', body: 'secreto', fetchImpl }).catch((e) => e);
    expect(err.message).toBe('WhatsApp API 400 code=131030 type=OAuthException');
    expect(err.message).not.toContain('TOKEN-SECRETO');
    expect(admin.tables.messages).toHaveLength(0);
  });

  test('número argentino: si Meta rechaza el 549 con 131030, reintenta sin el 9 y guarda el mensaje', async () => {
    const conversationId = conv();
    const fetchImpl = jest
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 400, json: async () => ({ error: { code: 131030, type: 'OAuthException' } }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ messages: [{ id: 'wamid.AR1' }] }) });
    const r = await sendText(admin, { businessId: BIZ, conversationId, to: '5491122334455', body: 'Hola!', fetchImpl });
    expect(r).toEqual({ waMessageId: 'wamid.AR1' });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetchImpl.mock.calls[0][1].body).to).toBe('5491122334455');
    expect(JSON.parse(fetchImpl.mock.calls[1][1].body).to).toBe('541122334455');
  });

  test('otro error de Meta (token vencido) no se reintenta con otro formato de número', async () => {
    const conversationId = conv();
    const fetchImpl = fakeFetch(401, { error: { code: 190, type: 'OAuthException' } });
    await expect(sendText(admin, { businessId: BIZ, conversationId, to: '5491122334455', body: 'x', fetchImpl })).rejects.toThrow('code=190');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  test('rechaza un teléfono inválido o un texto vacío sin llamar a Meta', async () => {
    const fetchImpl = fakeFetch(200, {});
    await expect(sendText(admin, { businessId: BIZ, conversationId: 'c', to: 'abc', body: 'x', fetchImpl })).rejects.toThrow('Teléfono');
    await expect(sendText(admin, { businessId: BIZ, conversationId: 'c', to: '5491122334455', body: '  ', fetchImpl })).rejects.toThrow('vacío');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test('sin WhatsApp configurado y activo no manda nada', async () => {
    admin.tables.whatsappConfig[0].isActive = false;
    const fetchImpl = fakeFetch(200, {});
    await expect(sendText(admin, { businessId: BIZ, conversationId: 'c', to: '5491122334455', body: 'x', fetchImpl })).rejects.toThrow('configurado');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test('corta los mensajes larguísimos', async () => {
    const conversationId = conv();
    const fetchImpl = fakeFetch(200, { messages: [{ id: 'w' }] });
    await sendText(admin, { businessId: BIZ, conversationId, to: '5491122334455', body: 'a'.repeat(5000), fetchImpl });
    expect(JSON.parse(fetchImpl.mock.calls[0][1].body).text.body).toHaveLength(1000);
  });
});