// Pruebas de /api/inbox con un cliente de Supabase simulado (sin base real).
const request = require('supertest');

const llamadas = [];
let respuestas = []; // una por cada consulta, en orden; si se acaban se repite la última

function mockSupabase() {
  const q = {
    from: (t) => { llamadas.push(['from', t]); return q; },
    select: (...a) => { llamadas.push(['select', ...a]); return q; },
    update: (p) => { llamadas.push(['update', p]); return q; },
    eq: (c, v) => { llamadas.push(['eq', c, v]); return q; },
    gt: (c, v) => { llamadas.push(['gt', c, v]); return q; },
    order: (...a) => { llamadas.push(['order', ...a]); return q; },
    limit: (...a) => { llamadas.push(['limit', ...a]); return q; },
    maybeSingle: () => Promise.resolve(siguiente()),
    then: (ok, ko) => Promise.resolve(siguiente()).then(ok, ko),
  };
  return q;
}
function siguiente() {
  return respuestas.length > 1 ? respuestas.shift() : respuestas[0] ?? { data: null, error: null };
}

jest.mock('../middlewares/auth', () => ({
  authMiddleware: (req, res, next) => {
    req.supabase = mockSupabase();
    req.businessId = 'biz-1';
    req.user = { id: 'user-1' };
    next();
  },
  verifyToken: (req, res, next) => next(),
}));

jest.mock('../config/supabaseAdmin', () => ({ getSupabaseAdmin: jest.fn() }));
jest.mock('../services/whatsappSender', () => ({ sendText: jest.fn(), syncDisplayNumber: jest.fn(), SENDER_BUSINESS: 'owner', SENDER_AI: 'ai' }));
const { getSupabaseAdmin } = require('../config/supabaseAdmin');
const { sendText, syncDisplayNumber } = require('../services/whatsappSender');
const { resetSyncCooldown } = require('../controllers/inboxController');

const app = require('../app');
const paso = (n) => llamadas.filter((l) => l[0] === n);
const ID = '11111111-1111-4111-8111-111111111111';

beforeEach(() => {
  llamadas.length = 0;
  respuestas = [{ data: null, error: null }];
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe('GET /api/inbox/conversations', () => {
  test('filtra por el emprendimiento del token y arma la respuesta', async () => {
    respuestas = [
      {
        data: [
          {
            id: 'c1', aiEnabled: true, unreadCount: 2, notes: null, lastMessageAt: '2026-11-26T10:00:00Z', lastInboundAt: null,
            contacts: { id: 'k1', name: 'María', phoneNumber: '5491122334455', stage: 'NUEVO', clientId: null },
            messages: [{ body: 'Hola', type: 'text', direction: 'INBOUND', sender: 'customer', createdAt: '2026-11-26T10:00:00Z' }],
          },
          { id: 'c2', aiEnabled: null, unreadCount: null, notes: 'x', lastMessageAt: null, contacts: { id: 'k2' }, messages: [] },
        ],
        error: null,
      },
    ];
    const res = await request(app).get('/api/inbox/conversations');
    expect(res.status).toBe(200);
    expect(paso('eq')).toContainEqual(['eq', 'businessId', 'biz-1']);
    expect(res.body[0]).toEqual({
      id: 'c1', aiEnabled: true, unreadCount: 2, notes: '', lastMessageAt: '2026-11-26T10:00:00Z', lastInboundAt: null,
      contact: { id: 'k1', name: 'María', phoneNumber: '5491122334455', stage: 'NUEVO', clientId: null },
      lastMessage: { body: 'Hola', type: 'text', direction: 'INBOUND', sender: 'customer', createdAt: '2026-11-26T10:00:00Z' },
    });
    expect(res.body[1]).toMatchObject({ aiEnabled: false, unreadCount: 0, lastMessage: null });
  });

  test('?unread=true agrega el filtro de no leídas', async () => {
    respuestas = [{ data: [], error: null }];
    await request(app).get('/api/inbox/conversations?unread=true');
    expect(paso('gt')).toContainEqual(['gt', 'unreadCount', 0]);
  });

  test('un error de la base da 500 sin detalles', async () => {
    respuestas = [{ data: null, error: { code: 'XX', message: 'secreto interno' } }];
    const res = await request(app).get('/api/inbox/conversations');
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('secreto interno');
  });
});

describe('GET /api/inbox/conversations/:id/messages', () => {
  test('devuelve los mensajes del más viejo al más nuevo', async () => {
    respuestas = [
      { data: { id: ID }, error: null }, // la conversación es de este emprendimiento
      { data: [{ id: 'm2', createdAt: '2' }, { id: 'm1', createdAt: '1' }], error: null }, // vienen del más nuevo
    ];
    const res = await request(app).get(`/api/inbox/conversations/${ID}/messages`);
    expect(res.status).toBe(200);
    expect(res.body.map((m) => m.id)).toEqual(['m1', 'm2']);
    expect(paso('eq')).toContainEqual(['eq', 'conversationId', ID]);
  });

  test('una conversación de otro emprendimiento da 404 y no trae mensajes', async () => {
    respuestas = [{ data: null, error: null }];
    const res = await request(app).get(`/api/inbox/conversations/${ID}/messages`);
    expect(res.status).toBe(404);
    expect(paso('from').map((l) => l[1])).toEqual(['conversations']);
  });

  test('un id que no es UUID da 400', async () => {
    const res = await request(app).get('/api/inbox/conversations/no-es-uuid/messages');
    expect(res.status).toBe(400);
    expect(llamadas).toHaveLength(0);
  });
});

describe('PATCH /api/inbox/conversations/:id', () => {
  test('prende la IA y filtra por emprendimiento', async () => {
    respuestas = [{ data: { id: ID, aiEnabled: true, unreadCount: 0, notes: '' }, error: null }];
    const res = await request(app).patch(`/api/inbox/conversations/${ID}`).send({ aiEnabled: true });
    expect(res.status).toBe(200);
    expect(paso('update')[0][1]).toEqual({ aiEnabled: true });
    expect(paso('eq')).toEqual(expect.arrayContaining([['eq', 'id', ID], ['eq', 'businessId', 'biz-1']]));
  });

  test('cambia la etapa del contacto (no de la conversación) y filtra por emprendimiento', async () => {
    respuestas = [
      { data: { id: ID, contacts: { id: 'k1' } }, error: null }, // la conversación es de este emprendimiento
      { data: null, error: null }, // update del contacto
    ];
    const res = await request(app).patch(`/api/inbox/conversations/${ID}`).send({ stage: 'INTERESADO' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: ID, stage: 'INTERESADO' });
    const u = paso('update');
    expect(u).toHaveLength(1);
    expect(u[0][1]).toEqual({ stage: 'INTERESADO' });
    expect(paso('from').map((l) => l[1])).toEqual(['conversations', 'contacts']);
    expect(paso('eq')).toEqual(expect.arrayContaining([['eq', 'id', 'k1'], ['eq', 'businessId', 'biz-1']]));
  });

  test('una etapa que no existe da 400', async () => {
    const res = await request(app).patch(`/api/inbox/conversations/${ID}`).send({ stage: 'VIP' });
    expect(res.status).toBe(400);
    expect(paso('update')).toHaveLength(0);
  });

  test('read:true pone los no leídos en 0', async () => {
    respuestas = [{ data: { id: ID }, error: null }];
    await request(app).patch(`/api/inbox/conversations/${ID}`).send({ read: true });
    expect(paso('update')[0][1]).toEqual({ unreadCount: 0 });
  });

  test('no deja cambiar otros campos (businessId, contactId...)', async () => {
    const res = await request(app).patch(`/api/inbox/conversations/${ID}`).send({ businessId: 'otro', aiEnabled: true });
    expect(res.status).toBe(400);
    expect(paso('update')).toHaveLength(0);
  });

  test('body vacío o con valores inválidos da 400', async () => {
    for (const body of [{}, { aiEnabled: 'si' }, { read: false }, { notes: 'a'.repeat(2001) }]) {
      const res = await request(app).patch(`/api/inbox/conversations/${ID}`).send(body);
      expect(res.status).toBe(400);
    }
    expect(paso('update')).toHaveLength(0);
  });

  test('una conversación de otro emprendimiento da 404', async () => {
    respuestas = [{ data: null, error: null }];
    const res = await request(app).patch(`/api/inbox/conversations/${ID}`).send({ aiEnabled: true });
    expect(res.status).toBe(404);
  });
});

describe('GET /api/inbox/conversations/:id/orders', () => {
  test('trae los pedidos del cliente enlazado al contacto', async () => {
    respuestas = [
      { data: { id: ID, contacts: { id: 'k1', phoneNumber: '5491122334455', clientId: 'cl-1' } }, error: null },
      { data: [{ id: 'o1', status: 'PENDING' }], error: null },
    ];
    const res = await request(app).get(`/api/inbox/conversations/${ID}/orders`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([{ id: 'o1', status: 'PENDING' }]);
    expect(paso('eq')).toEqual(expect.arrayContaining([['eq', 'clientsId', 'cl-1'], ['eq', 'businessId', 'biz-1']]));
  });

  test('si el contacto no tiene cliente, lo busca por teléfono', async () => {
    respuestas = [
      { data: { id: ID, contacts: { id: 'k1', phoneNumber: '5491122334455', clientId: null } }, error: null },
      { data: { id: 'cl-9' }, error: null },
      { data: [], error: null },
    ];
    await request(app).get(`/api/inbox/conversations/${ID}/orders`);
    expect(paso('eq')).toContainEqual(['eq', 'phoneNumber', '5491122334455']);
    expect(paso('eq')).toContainEqual(['eq', 'clientsId', 'cl-9']);
  });

  test('sin cliente conocido devuelve una lista vacía', async () => {
    respuestas = [
      { data: { id: ID, contacts: { id: 'k1', phoneNumber: null, clientId: null } }, error: null },
    ];
    const res = await request(app).get(`/api/inbox/conversations/${ID}/orders`);
    expect(res.body).toEqual([]);
  });
});

describe('POST /api/inbox/conversations/:id/messages', () => {
  const reciente = () => new Date(Date.now() - 60 * 60 * 1000).toISOString();
  let adminCalls;
  beforeEach(() => {
    adminCalls = [];
    const adm = { from: (t) => adm, update: (p) => { adminCalls.push(['update', p]); return adm; }, eq: (c, v) => { adminCalls.push(['eq', c, v]); return adm; }, then: (ok) => Promise.resolve({ error: null }).then(ok) };
    getSupabaseAdmin.mockReturnValue(adm);
    sendText.mockReset().mockResolvedValue({ waMessageId: 'wamid.x' });
  });

  test('envía el mensaje como emprendedor y apaga la IA', async () => {
    respuestas = [{ data: { id: ID, lastInboundAt: reciente(), contacts: { phoneNumber: '5491122334455' } }, error: null }];
    const res = await request(app).post(`/api/inbox/conversations/${ID}/messages`).send({ body: '  Hola, soy Lorena  ' });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ sent: true, aiEnabled: false });
    expect(sendText).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ businessId: 'biz-1', conversationId: ID, to: '5491122334455', body: 'Hola, soy Lorena', sender: 'owner' }));
    expect(adminCalls).toContainEqual(['update', { aiEnabled: false }]);
    expect(adminCalls).toContainEqual(['eq', 'businessId', 'biz-1']);
  });

  test('pasadas 24 h del último mensaje del cliente no envía', async () => {
    const vieja = new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString();
    respuestas = [{ data: { id: ID, lastInboundAt: vieja, contacts: { phoneNumber: '5491122334455' } }, error: null }];
    const res = await request(app).post(`/api/inbox/conversations/${ID}/messages`).send({ body: 'hola' });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('WINDOW_CLOSED');
    expect(sendText).not.toHaveBeenCalled();
  });

  test('una conversación de otro emprendimiento da 404 y no envía', async () => {
    respuestas = [{ data: null, error: null }];
    const res = await request(app).post(`/api/inbox/conversations/${ID}/messages`).send({ body: 'hola' });
    expect(res.status).toBe(404);
    expect(sendText).not.toHaveBeenCalled();
  });

  test('mensaje vacío, largo o con campos de más da 400', async () => {
    for (const body of [{}, { body: '   ' }, { body: 'a'.repeat(1001) }, { body: 'hola', to: '5491100000000' }]) {
      const res = await request(app).post(`/api/inbox/conversations/${ID}/messages`).send(body);
      expect(res.status).toBe(400);
    }
    expect(sendText).not.toHaveBeenCalled();
  });

  test('errores de Meta se traducen sin filtrar detalles', async () => {
    respuestas = [{ data: { id: ID, lastInboundAt: reciente(), contacts: { phoneNumber: '5491122334455' } }, error: null }];
    const e = Object.assign(new Error('WhatsApp API 400 code=131030 type=OAuthException'), { waCode: 131030 });
    sendText.mockRejectedValueOnce(e);
    let res = await request(app).post(`/api/inbox/conversations/${ID}/messages`).send({ body: 'hola' });
    expect(res.status).toBe(422);
    sendText.mockRejectedValueOnce(new Error('token EAAB123 inválido'));
    res = await request(app).post(`/api/inbox/conversations/${ID}/messages`).send({ body: 'hola' });
    expect(res.status).toBe(502);
    expect(JSON.stringify(res.body)).not.toContain('EAAB123');
    expect(adminCalls).toHaveLength(0); // si no salió, la IA sigue como estaba
  });
});

describe('GET /api/inbox/account', () => {
  test('devuelve el número de WhatsApp del emprendimiento del token y no pide el token de Meta', async () => {
    respuestas = [{ data: { displayPhoneNumber: '+54 9 11 5120-9900', isActive: true }, error: null }];
    const res = await request(app).get('/api/inbox/account');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ displayPhoneNumber: '+54 9 11 5120-9900', isActive: true });
    expect(paso('from')).toContainEqual(['from', 'whatsappConfig']);
    expect(paso('eq')).toContainEqual(['eq', 'businessId', 'biz-1']);
    expect(JSON.stringify(paso('select'))).not.toContain('ACCESS_TOKEN');
  });

  test('sin cuenta de WhatsApp conectada devuelve número null y no activa', async () => {
    respuestas = [{ data: null, error: null }];
    const res = await request(app).get('/api/inbox/account');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ displayPhoneNumber: null, isActive: false });
  });

  test('un error de la base da 500 sin detalles', async () => {
    respuestas = [{ data: null, error: { code: 'XX', message: 'secreto interno' } }];
    const res = await request(app).get('/api/inbox/account');
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('secreto interno');
  });
});

describe('GET /api/inbox/account: número que se pide a Meta', () => {
  beforeEach(() => {
    resetSyncCooldown();
    syncDisplayNumber.mockReset();
    getSupabaseAdmin.mockReturnValue({ admin: true });
  });

  test('cuenta conectada sin número guardado: se lo pide a Meta y lo devuelve', async () => {
    respuestas = [{ data: { displayPhoneNumber: null, isActive: true }, error: null }];
    syncDisplayNumber.mockResolvedValue('+54 9 11 5120-9900');
    const res = await request(app).get('/api/inbox/account');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ displayPhoneNumber: '+54 9 11 5120-9900', isActive: true });
    expect(syncDisplayNumber).toHaveBeenCalledWith({ admin: true }, 'biz-1');
  });

  test('si Meta no lo da (token vencido, etc.) devuelve null sin tirar error', async () => {
    respuestas = [{ data: { displayPhoneNumber: null, isActive: true }, error: null }];
    syncDisplayNumber.mockResolvedValue(null);
    const res = await request(app).get('/api/inbox/account');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ displayPhoneNumber: null, isActive: true });
  });

  test('con el número ya guardado no le pregunta a Meta', async () => {
    respuestas = [{ data: { displayPhoneNumber: '+54 9 11 5120-9900', isActive: true }, error: null }];
    await request(app).get('/api/inbox/account');
    expect(syncDisplayNumber).not.toHaveBeenCalled();
  });

  test('con la cuenta desactivada tampoco le pregunta a Meta', async () => {
    respuestas = [{ data: { displayPhoneNumber: null, isActive: false }, error: null }];
    const res = await request(app).get('/api/inbox/account');
    expect(res.body).toEqual({ displayPhoneNumber: null, isActive: false });
    expect(syncDisplayNumber).not.toHaveBeenCalled();
  });

  test('no insiste: dos pedidos seguidos consultan a Meta una sola vez', async () => {
    respuestas = [{ data: { displayPhoneNumber: null, isActive: true }, error: null }];
    syncDisplayNumber.mockResolvedValue(null);
    await request(app).get('/api/inbox/account');
    await request(app).get('/api/inbox/account');
    expect(syncDisplayNumber).toHaveBeenCalledTimes(1);
  });

  test('si falla la consulta a Meta con una excepción, igual responde 200', async () => {
    respuestas = [{ data: { displayPhoneNumber: null, isActive: true }, error: null }];
    syncDisplayNumber.mockRejectedValue(new Error('boom'));
    const res = await request(app).get('/api/inbox/account');
    expect(res.status).toBe(200);
    expect(res.body.displayPhoneNumber).toBeNull();
  });
});
